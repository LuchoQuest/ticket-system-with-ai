import { randomUUID } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query } from '../../database/index.js';
import {
  answerSupportFollowUp,
  classifyTicket,
  interpretAssistantIntent,
  type AssistantIntent,
  type AssistantTicketContext
} from './service.js';
import { createAuditLog } from '../audit/service.js';

type UserRole = 'admin' | 'agent' | 'customer';
type TicketField = 'priority' | 'status' | 'owner';
type AssistantUser = { name: string; email: string; role: UserRole };
type TicketRecord = {
  id: number;
  title: string;
  customer_name: string;
  request_text: string;
  attachment_url: string | null;
  status: string;
  category: string;
  priority: string;
  summary: string;
  next_step: string | null;
  owner: string | null;
  created_at: Date;
  updated_at: Date;
};
type PendingPayload =
  | { kind: 'update_ticket'; ticketId: number; field: TicketField; value: string | null }
  | { kind: 'create_ticket'; customerName: string; requestText: string }
  | {
      kind: 'bulk_update';
      ticketIds: number[];
      changes: { priority?: string; status?: string; owner?: string };
    };
type RecommendedStepContext = {
  source: 'recommended_step';
  ticketId: number;
  preparedMessage: string;
  userInstruction?: string;
};
type PendingClarificationPayload = {
  kind: 'clarify_update';
  field: TicketField;
  value: string | null;
};
type ReadTicketQuery =
  | { kind: 'assigned_to_me' }
  | { kind: 'unresolved' }
  | { kind: 'most_important' };

interface AssistantResponse {
  reply: string;
  action?: {
    type: string;
    ticketId?: number;
    ticketIds?: number[];
    field?: string;
    value?: string | null;
  };
  confirmation?: { id: string; description: string };
  ticket?: TicketRecord;
}

const userSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  role: z.enum(['admin', 'agent', 'customer'])
});
const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  user: userSchema,
  context: z.object({
    source: z.literal('recommended_step'),
    ticketId: z.number().int().positive(),
    preparedMessage: z.string().trim().min(1).max(2000),
    userInstruction: z.string().trim().max(1000).optional()
  }).optional()
});
const confirmSchema = z.object({
  confirmationId: z.string().uuid(),
  approved: z.boolean(),
  user: userSchema
});

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const canManage = (user: AssistantUser) => user.role === 'admin' || user.role === 'agent';

const saveMessage = async (
  email: string,
  role: 'user' | 'assistant',
  message: string,
  pendingActionId: string | null = null
) => {
  await query(
    `INSERT INTO ai_chat_messages (user_email, role, message, pending_action_id)
     VALUES ($1, $2, $3, $4)`,
    [normalizeEmail(email), role, message, pendingActionId]
  );
};

const respond = async (
  res: Response,
  email: string,
  payload: AssistantResponse,
  status = 200
) => {
  await saveMessage(email, 'assistant', payload.reply, payload.confirmation?.id || null);
  res.status(status).json(payload);
};

const getTicketId = (message: string) => {
  const match = message.match(/(?:ticket|#|id)\s*#?\s*(\d+)|\b(\d+)\b/i);
  const value = match?.[1] || match?.[2];
  return value ? Number(value) : null;
};

const getPriority = (message: string) => {
  const normalized = message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(high|alta|alto|urgente|critica|critico)\b/i.test(normalized)) return 'High';
  if (/\b(medium|media|medio|normal)\b/i.test(normalized)) return 'Medium';
  if (/\b(low|baja|bajo|menor)\b/i.test(normalized)) return 'Low';
  return null;
};

const getStatus = (message: string) => {
  const words = message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9_]+/)
    .filter(Boolean);
  if (words.some(word => ['open', 'abierto', 'abrir', 'reabrir', 'pendiente'].includes(word))) return 'open';
  if (
    words.includes('in_progress')
    || words.includes('progreso')
    || words.some(word => ['proceso', 'trabaj', 'curso'].some(stem => word.startsWith(stem)))
  ) return 'in_progress';
  if (
    words.includes('resolved')
    || words.some(word => [
      'resuelt', 'cerrad', 'cerrar', 'solucion', 'finaliz', 'complet'
    ].some(stem => word.startsWith(stem)))
    || words.some(word => word === 'listo' || word === 'lista')
  ) return 'resolved';
  return null;
};

const getOwner = (message: string) => {
  const match = message.match(
    /(?:asigna(?:r|me|lo)?|responsable|owner|a\s+cargo\s+de|encargad[oa])\s+(?:a\s+|es\s+)?["']?([a-záéíóúñü\s.]+)["']?/i
  );
  return match?.[1]?.trim().replace(/\s+(el|la|ticket|id).*$/i, '') || null;
};

const refersToCurrentUser = (value: string) => {
  const normalized = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return /^(me|mi|a mi|yo|myself|me mismo|para mi)$/.test(normalized);
};

const requestsSelfAssignment = (message: string) =>
  /\b(as[ií]gna(?:me|melo)|asignar(?:me)?|para\s+m[ií]|a\s+m[ií])\b/i.test(message);

const normalizedWords = (message: string) =>
  message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9_#]+/)
    .filter(Boolean);

const hasStem = (words: string[], stems: string[]) =>
  words.some(word => stems.some(stem => word.startsWith(stem)));

const CHANGE_STEMS = [
  'cambi', 'actualiz', 'pon', 'pong', 'marc', 'muev', 'mov',
  'pas', 'dej', 'establec', 'qued', 'deber', 'quier', 'necesit',
  'asign', 'cerr', 'reabr', 'resolv', 'solucion'
];

const hasNegatedChange = (words: string[]) =>
  words.some((word, index) =>
    word === 'no'
    && words.slice(index + 1, index + 4).some(candidate =>
      CHANGE_STEMS.some(stem => candidate.startsWith(stem))
    )
  );

const requestsExplicitAdministrativeUpdate = (
  message: string,
  field: TicketField
) => {
  const words = normalizedWords(message);
  const requestsChange = hasStem(words, CHANGE_STEMS);
  if (!requestsChange || hasNegatedChange(words)) return false;

  const referencesTicket =
    words.some(word => word === 'ticket' || word === 'caso' || /^#?\d+$/.test(word));
  if (field === 'status') {
    const mentionsField = words.includes('estado') || words.includes('status');
    const hasStatusValue = getStatus(message) !== null;
    const usesStatusAction = hasStem(words, [
      'cambi', 'pon', 'pong', 'marc', 'muev', 'pas', 'dej',
      'establec', 'qued', 'cerr', 'reabr', 'resolv'
    ]);
    return hasStatusValue && (mentionsField || referencesTicket || usesStatusAction);
  }
  if (field === 'priority') {
    return getPriority(message) !== null
      && (
        words.includes('prioridad')
        || words.includes('priority')
        || referencesTicket
      );
  }
  return hasStem(words, ['asign'])
    || words.includes('responsable')
    || words.includes('owner')
    || words.includes('cargo')
    || hasStem(words, ['encarg']);
};

const isTroubleshootingFollowUp = (message: string) =>
  /\b(no\s+(?:me\s+)?funcion[oó]|no\s+funciona|ya\s+(?:lo\s+)?(?:hice|intent[eé]|prob[eé])|qu[eé]\s+hago|siguiente\s+paso)\b/i.test(message);

const isSupportGuidanceRequest = (message: string) => {
  const words = normalizedWords(message);
  return isTroubleshootingFollowUp(message)
    || hasNegatedChange(words)
    || (
      hasStem(words, ['revis', 'diagnostic', 'prob', 'intent', 'ayud', 'orient'])
      && hasStem(words, ['dime', 'dec', 'explic', 'que', 'cual', 'despues', 'siguient'])
    );
};

type RequestedUpdate = {
  field: TicketField;
  value: string | null;
};

const getRequestedUpdate = (
  message: string,
  user?: AssistantUser
): RequestedUpdate | null => {
  if (requestsExplicitAdministrativeUpdate(message, 'status')) {
    const status = getStatus(message);
    if (status) return { field: 'status', value: status };
  }
  if (requestsExplicitAdministrativeUpdate(message, 'priority')) {
    const priority = getPriority(message);
    if (priority) return { field: 'priority', value: priority };
  }
  if (requestsExplicitAdministrativeUpdate(message, 'owner')) {
    const owner = requestsSelfAssignment(message)
      ? user?.name || 'me'
      : getOwner(message);
    if (owner) return { field: 'owner', value: owner };
  }
  return null;
};

const getReadTicketQuery = (message: string): ReadTicketQuery | null => {
  const words = normalizedWords(message);
  const mentionsTickets = words.some(word =>
    word === 'ticket'
    || word === 'tickets'
    || word === 'caso'
    || word === 'casos'
  );
  const asksWhich = hasStem(words, ['cual', 'que', 'dime', 'muestr', 'list']);

  if (
    mentionsTickets
    && (
      (
        hasStem(words, ['asign'])
        && (
          words.includes('me')
          || words.includes('tengo')
          || words.includes('mios')
          || words.includes('mis')
        )
      )
      || /\b(?:a\s+mi\s+cargo|a\s+mi\s+nombre|mis\s+(?:tickets|casos)|(?:tickets|casos)\s+mios)\b/i.test(message)
    )
  ) {
    return { kind: 'assigned_to_me' };
  }

  if (
    (mentionsTickets || asksWhich)
    && (
      hasStem(words, ['important', 'prioritari', 'urgent'])
      || /\batender\s+primero\b/i.test(message)
      || /\bmayor\s+prioridad\b/i.test(message)
    )
  ) {
    return { kind: 'most_important' };
  }

  if (
    mentionsTickets
    && (
      words.includes('pendientes')
      || words.includes('pendiente')
      || /\bfaltan?\s+por\s+(?:resolver|solucionar|cerrar)\b/i.test(message)
      || /\b(?:sin|no)\s+(?:resolver|resueltos?|solucionados?|cerrados?)\b/i.test(message)
    )
  ) {
    return { kind: 'unresolved' };
  }

  return null;
};

const getLocalBulkIntent = (
  message: string,
  user: AssistantUser
): AssistantIntent | null => {
  const normalized = message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const targetsMultiple = ['todo', 'todos', 'toda', 'todas', 'varios', 'varias', 'cada']
    .some(term => normalized.split(/\s+/).includes(term));
  const requestsChange = ['cambia', 'cambiar', 'actualiza', 'actualizar', 'asigna', 'asignar', 'marca', 'marcar', 'cierra', 'cerrar']
    .some(term => normalized.split(/\s+/).includes(term));
  if (!targetsMultiple || !requestsChange) return null;

  const args: Extract<AssistantIntent, { name: 'bulk_update_tickets' }>['args'] = {};
  if (/\babiertos?\b/i.test(message)) args.filterStatus = 'open';
  if (/\ben\s+progreso\b/i.test(message) && !/\b(a|como)\s+(?:estado\s+)?en\s+progreso\b/i.test(message)) {
    args.filterStatus = 'in_progress';
  }
  if (/\bresueltos?|cerrados?\b/i.test(message)) args.filterStatus = 'resolved';
  if (/\bsin\s+(?:responsable|asignar|owner)\b/i.test(message)) args.ownerFilter = 'unassigned';
  const ownerMatch = message.match(
    /(?:asignados?|responsable|owner)\s+(?:a\s+)?["']?([a-záéíóúñü\s.]+?)(?=\s+(?:a|con|en)\s+(?:prioridad|estado)|$)/i
  );
  if (ownerMatch?.[1]?.trim()) args.filterOwner = ownerMatch[1].trim();

  if (/\b(a|como)\s+(?:estado\s+)?en\s+progreso\b/i.test(message)) args.newStatus = 'in_progress';
  if (/\b(a|como)\s+(?:estado\s+)?resuelt[oa]s?\b/i.test(message)) args.newStatus = 'resolved';
  if (/\b(a|como)\s+(?:estado\s+)?abiert[oa]s?\b/i.test(message)) args.newStatus = 'open';

  const priority = getPriority(message);
  if (priority && /\bprioridad\b/i.test(message)) args.newPriority = priority;
  if (requestsSelfAssignment(message) || /\bmi\s+usuario\b/i.test(message)) {
    args.newOwner = user.name;
  }

  return Object.keys(args).some(key => key.startsWith('new'))
    ? { name: 'bulk_update_tickets', args }
    : null;
};

const getCreation = (message: string, user: AssistantUser) => {
  const match = message.match(
    /(?:crea(?:r|me)?|cr[eé]ame|crees|nuevo)\s+(?:un\s+)?ticket\b(.*)$/i
  );
  const details = match?.[1]?.trim();
  if (!details) return null;

  if (user.role === 'customer') {
    const requestText = details
      .replace(/^(?::|-|porque|ya\s+que|debido\s+a\s+que|pues)\s*/i, '')
      .trim();
    return requestText
      ? { customerName: user.name, requestText }
      : null;
  }

  const managedDetails = details.match(
    /^(?:para\s+(?:(?:el\s+)?cliente\s+)?|(?:el\s+)?cliente\s+)(.+?)(?:\s*:\s*|\s+-\s+|\s+(?:porque|ya\s+que|debido\s+a\s+que|pues)\s+)(.+)$/i
  );
  if (!managedDetails?.[1]?.trim() || !managedDetails[2]?.trim()) return null;

  return {
    customerName: managedDetails[1].trim(),
    requestText: managedDetails[2].trim()
  };
};

const priorityLabel = (priority: string) => ({
  High: 'alta',
  Medium: 'media',
  Low: 'baja'
}[priority] || priority);

const statusLabel = (status: string) => ({
  open: 'abierto',
  in_progress: 'en progreso',
  resolved: 'resuelto'
}[status] || status);

const formatTicket = (ticket: TicketRecord, includeAiSummary = true) =>
  `#${ticket.id} - ${ticket.customer_name}: ${includeAiSummary ? ticket.summary : ticket.title} (prioridad ${priorityLabel(ticket.priority)}, ${statusLabel(ticket.status)}, responsable: ${ticket.owner || 'sin asignar'})`;

const visibleTickets = async (user: AssistantUser) => {
  if (canManage(user)) {
    return (await query<TicketRecord>('SELECT * FROM tickets ORDER BY created_at DESC')).rows;
  }
  return (
    await query<TicketRecord>(
      'SELECT * FROM tickets WHERE customer_name = $1 OR owner = $1 ORDER BY created_at DESC',
      [user.name]
    )
  ).rows;
};

const visibleTicket = async (id: number, user: AssistantUser) =>
  (await visibleTickets(user)).find(ticket => ticket.id === id) || null;

const ticketContextFor = (
  tickets: TicketRecord[],
  user: AssistantUser
): AssistantTicketContext[] => tickets.map(ticket => ({
  id: ticket.id,
  title: ticket.title,
  customerName: ticket.customer_name,
  requestText: ticket.request_text,
  status: ticket.status,
  category: ticket.category,
  priority: ticket.priority,
  owner: ticket.owner,
  createdAt: ticket.created_at,
  updatedAt: ticket.updated_at,
  ...(canManage(user)
    ? {
        summary: ticket.summary,
        nextStep: ticket.next_step
      }
    : {})
}));

const describeTicket = (ticket: TicketRecord, user: AssistantUser) => (
  canManage(user)
    ? [
        `Ticket #${ticket.id} - ${ticket.customer_name}`,
        `Resumen IA: ${ticket.summary}`,
        `Paso a seguir: ${ticket.next_step || 'no disponible para este ticket'}.`,
        `Solicitud: ${ticket.request_text}`,
        `Clasificación: ${ticket.category}, prioridad ${ticket.priority}, estado ${ticket.status}.`,
        `Responsable: ${ticket.owner || 'sin asignar'}.`
      ]
    : [
        `Ticket #${ticket.id} - ${ticket.customer_name}`,
        `Solicitud: ${ticket.request_text}`,
        `Estado: ${ticket.status}.`,
        `Responsable: ${ticket.owner || 'sin asignar'}.`
      ]
).join('\n');

const recentConversation = async (email: string) => {
  const result = await query<{ role: 'user' | 'assistant'; message: string }>(
    `SELECT role, message
     FROM ai_chat_messages
     WHERE user_email = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 10`,
    [normalizeEmail(email)]
  );
  return result.rows.reverse();
};

const savePendingClarification = async (
  user: AssistantUser,
  update: RequestedUpdate
) => {
  const email = normalizeEmail(user.email);
  await query(
    `DELETE FROM ai_pending_actions
     WHERE user_email = $1 AND action_type = 'clarify_update'`,
    [email]
  );
  await query(
    `INSERT INTO ai_pending_actions
      (id, user_email, action_type, payload, description, expires_at)
     VALUES ($1, $2, 'clarify_update', $3::jsonb, $4, CURRENT_TIMESTAMP + INTERVAL '15 minutes')`,
    [
      randomUUID(),
      email,
      JSON.stringify({ kind: 'clarify_update', ...update }),
      'Esperando el ID del ticket para completar la actualización.'
    ]
  );
};

const consumePendingClarification = async (
  email: string
): Promise<RequestedUpdate | null> => {
  const result = await query<{ payload: PendingClarificationPayload }>(
    `DELETE FROM ai_pending_actions
     WHERE id = (
       SELECT id
       FROM ai_pending_actions
       WHERE user_email = $1
         AND action_type = 'clarify_update'
         AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC
       LIMIT 1
     )
     RETURNING payload`,
    [normalizeEmail(email)]
  );
  const payload = result.rows[0]?.payload;
  return payload?.kind === 'clarify_update'
    ? { field: payload.field, value: payload.value }
    : null;
};

const clearPendingClarification = async (email: string) => {
  await query(
    `DELETE FROM ai_pending_actions
     WHERE user_email = $1 AND action_type = 'clarify_update'`,
    [normalizeEmail(email)]
  );
};

const updateValueLabel = (field: TicketField, value: string | null) => {
  if (!value) return 'sin asignar';
  if (field === 'status') {
    return {
      open: 'abierto',
      in_progress: 'en progreso',
      resolved: 'resuelto'
    }[value] || value;
  }
  if (field === 'priority') {
    return {
      High: 'alta',
      Medium: 'media',
      Low: 'baja'
    }[value] || value;
  }
  return value;
};

const queueAction = async (
  user: AssistantUser,
  payload: PendingPayload,
  description: string
): Promise<AssistantResponse> => {
  const id = randomUUID();
  await query(
    `INSERT INTO ai_pending_actions
      (id, user_email, action_type, payload, description, expires_at)
     VALUES ($1, $2, $3, $4::jsonb, $5, CURRENT_TIMESTAMP + INTERVAL '15 minutes')`,
    [id, normalizeEmail(user.email), payload.kind, JSON.stringify(payload), description]
  );
  return {
    reply: `Necesito tu confirmación antes de continuar.\n${description}`,
    confirmation: { id, description }
  };
};

const prepareUpdate = async (
  id: number,
  user: AssistantUser,
  field: TicketField,
  value: string | null
) => {
  if (!canManage(user)) {
    return { reply: 'No tienes permisos para modificar tickets.' };
  }
  const ticket = await visibleTicket(id, user);
  if (!ticket) return { reply: `No encontré el ticket #${id}.` };
  const label = field === 'priority' ? 'la prioridad' : field === 'status' ? 'el estado' : 'el responsable';
  if (String(ticket[field] ?? '') === String(value ?? '')) {
    return {
      reply: `El ticket #${id} ya tiene ${label} en "${updateValueLabel(field, value)}". No se realizaron cambios.`
    };
  }
  return queueAction(
    user,
    { kind: 'update_ticket', ticketId: id, field, value },
    `Cambiar ${label} del ticket #${id} de "${updateValueLabel(field, ticket[field] ?? null)}" a "${updateValueLabel(field, value)}".`
  );
};

const executeUpdate = async (
  payload: Extract<PendingPayload, { kind: 'update_ticket' }>,
  user: AssistantUser
): Promise<AssistantResponse> => {
  if (!canManage(user)) return { reply: 'Ya no tienes permisos para ejecutar este cambio.' };
  const current = await visibleTicket(payload.ticketId, user);
  if (!current) return { reply: `El ticket #${payload.ticketId} ya no está disponible.` };
  if (String(current[payload.field] ?? '') === String(payload.value ?? '')) {
    return {
      reply: `El ticket #${payload.ticketId} ya tenía ese valor. No se realizaron cambios.`
    };
  }

  const result = await query<TicketRecord>(
    `UPDATE tickets SET ${payload.field} = $1, updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 RETURNING *`,
    [payload.value, payload.ticketId]
  );
  const ticket = result.rows[0];
  if (!ticket) throw new Error('Ticket update returned no data');
  await createAuditLog({
    ticket_id: payload.ticketId,
    actor: `${user.name} via Asistente IA`,
    action: payload.field === 'owner' ? 'owner_assigned' : `${payload.field}_changed`,
    field_changed: payload.field,
    old_value: current[payload.field] ?? null,
    new_value: payload.value
  });
  return {
    reply: `Cambio confirmado: ${formatTicket(ticket, canManage(user))}`,
    action: {
      type: 'ticket_updated',
      ticketId: payload.ticketId,
      field: payload.field,
      value: payload.value
    },
    ticket
  };
};

const executeCreation = async (
  payload: Extract<PendingPayload, { kind: 'create_ticket' }>,
  user: AssistantUser
): Promise<AssistantResponse> => {
  const classification = await classifyTicket(payload.requestText, payload.requestText);
  const result = await query<TicketRecord>(
    `INSERT INTO tickets (title, customer_name, request_text, category, priority, summary, next_step)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      classification.summary,
      payload.customerName,
      payload.requestText,
      classification.category,
      classification.priority,
      classification.summary,
      classification.next_step
    ]
  );
  const ticket = result.rows[0];
  if (!ticket) throw new Error('Ticket creation returned no data');
  await createAuditLog({
    ticket_id: ticket.id,
    actor: `${user.name} via Asistente IA`,
    action: 'ticket_created',
    new_value: `Ticket #${ticket.id} creado para "${payload.customerName}"`
  });
  await createAuditLog({
    ticket_id: ticket.id,
    actor: 'Sistema',
    action: 'ai_classified',
    field_changed: 'category / priority / summary / next_step',
    new_value: `Categoría: ${classification.category} | Prioridad: ${classification.priority} | Paso siguiente: ${classification.next_step}`
  });
  return {
    reply: `Creación confirmada: ${formatTicket(ticket, canManage(user))}`,
    action: { type: 'ticket_created', ticketId: ticket.id },
    ticket
  };
};

const executeBulkUpdate = async (
  payload: Extract<PendingPayload, { kind: 'bulk_update' }>,
  user: AssistantUser
): Promise<AssistantResponse> => {
  if (!canManage(user)) {
    return { reply: 'Ya no tienes permisos para ejecutar esta acción masiva.' };
  }

  let updates = 0;
  for (const ticketId of payload.ticketIds) {
    for (const [field, value] of Object.entries(payload.changes)) {
      await executeUpdate(
        {
          kind: 'update_ticket',
          ticketId,
          field: field as TicketField,
          value
        },
        user
      );
      updates += 1;
    }
  }

  return {
    reply: `Acción masiva completada: ${payload.ticketIds.length} tickets y ${updates} cambios aplicados.`,
    action: { type: 'tickets_updated', ticketIds: payload.ticketIds }
  };
};

const overview = (tickets: TicketRecord[], user: AssistantUser) => {
  const open = tickets.filter(ticket => ticket.status === 'open').length;
  const progress = tickets.filter(ticket => ticket.status === 'in_progress').length;
  const resolved = tickets.filter(ticket => ticket.status === 'resolved').length;
  const high = tickets.filter(ticket => ticket.priority === 'High').length;
  const unassigned = tickets.filter(ticket => !ticket.owner).length;
  const recent = tickets
    .slice(0, 5)
    .map(ticket => formatTicket(ticket, canManage(user)))
    .join('\n');
  return [
    `Hay ${tickets.length} tickets visibles: ${open} abiertos, ${progress} en progreso y ${resolved} resueltos.`,
    `Prioridad alta: ${high}. Sin responsable: ${unassigned}.`,
    recent ? `Más recientes:\n${recent}` : 'No hay tickets para resumir todavía.'
  ].join('\n');
};

const samePerson = (left: string | null, right: string) =>
  Boolean(left) && left!.trim().localeCompare(right.trim(), undefined, { sensitivity: 'accent' }) === 0;

const priorityWeight = (priority: string) => ({
  High: 3,
  Medium: 2,
  Low: 1
}[priority] || 0);

const byOperationalPriority = (left: TicketRecord, right: TicketRecord) => {
  const priorityDifference = priorityWeight(right.priority) - priorityWeight(left.priority);
  if (priorityDifference !== 0) return priorityDifference;
  return new Date(left.created_at).getTime() - new Date(right.created_at).getTime();
};

const handleReadTicketQuery = async (
  readQuery: ReadTicketQuery,
  user: AssistantUser,
  recentMessages: Array<{ role: 'user' | 'assistant'; message: string }>
): Promise<AssistantResponse> => {
  const allTickets = await visibleTickets(user);

  if (readQuery.kind === 'assigned_to_me') {
    const assigned = allTickets.filter(ticket => samePerson(ticket.owner, user.name));
    const active = assigned
      .filter(ticket => ticket.status !== 'resolved')
      .sort(byOperationalPriority);
    const resolvedCount = assigned.length - active.length;
    const resolvedNote = resolvedCount > 0
      ? `\nAdemás, tienes ${resolvedCount} ${resolvedCount === 1 ? 'ticket asignado ya resuelto' : 'tickets asignados ya resueltos'}.`
      : '';
    return {
      reply: active.length > 0
        ? `Tienes ${active.length} ${active.length === 1 ? 'ticket activo asignado' : 'tickets activos asignados'}:\n${active.map(ticket => formatTicket(ticket, canManage(user))).join('\n')}${resolvedNote}`
        : resolvedCount > 0
          ? `No tienes tickets activos asignados. Tienes ${resolvedCount} ${resolvedCount === 1 ? 'ticket asignado ya resuelto' : 'tickets asignados ya resueltos'}.`
          : 'No tienes tickets asignados actualmente.'
    };
  }

  if (readQuery.kind === 'unresolved') {
    const unresolved = allTickets
      .filter(ticket => ticket.status !== 'resolved')
      .sort(byOperationalPriority);
    return {
      reply: unresolved.length > 0
        ? `Hay ${unresolved.length} ${unresolved.length === 1 ? 'ticket pendiente' : 'tickets pendientes'} de resolver:\n${unresolved.map(ticket => formatTicket(ticket, canManage(user))).join('\n')}`
        : 'No hay tickets pendientes de resolver.'
    };
  }

  const previousUserMessage = [...recentMessages]
    .reverse()
    .find(item => item.role === 'user')
    ?.message;
  const previousQuery = previousUserMessage
    ? getReadTicketQuery(previousUserMessage)
    : null;
  let candidates = allTickets.filter(ticket => ticket.status !== 'resolved');
  let scopeDescription = 'entre los tickets pendientes';

  if (previousQuery?.kind === 'assigned_to_me') {
    candidates = candidates.filter(ticket => samePerson(ticket.owner, user.name));
    scopeDescription = 'entre tus tickets asignados pendientes';
  }

  candidates.sort(byOperationalPriority);

  const mostImportant = candidates[0];
  if (!mostImportant) {
    return { reply: `No hay tickets pendientes ${scopeDescription.replace(/^entre /, 'en ')}.` };
  }

  const samePriorityCount = candidates.filter(
    ticket => ticket.priority === mostImportant.priority
  ).length;
  const tieReason = samePriorityCount > 1
    ? ' Entre los que tienen esa prioridad, es el más antiguo.'
    : '';
  return {
    reply: [
      `El ticket más importante ${scopeDescription} es el #${mostImportant.id}: "${mostImportant.title}".`,
      `Tiene prioridad ${priorityLabel(mostImportant.priority)} y está ${statusLabel(mostImportant.status)}.${tieReason}`,
      canManage(user) && mostImportant.next_step
        ? `Paso recomendado: ${mostImportant.next_step}`
        : null
    ].filter(Boolean).join('\n')
  };
};

const handleGeminiIntent = async (
  intent: AssistantIntent,
  user: AssistantUser
): Promise<AssistantResponse> => {
  if (intent.name === 'create_ticket') {
    if (canManage(user) && !intent.args.customerName?.trim()) {
      return {
        reply: 'Claro. Indícame el nombre del cliente para preparar el ticket.'
      };
    }
    const customerName = user.role === 'customer'
      ? user.name
      : intent.args.customerName!.trim();
    return queueAction(
      user,
      {
        kind: 'create_ticket',
        customerName,
        requestText: intent.args.requestText
      },
      `Crear un ticket para "${customerName}": "${intent.args.requestText}".`
    );
  }

  if (intent.name === 'update_ticket') {
    if (!canManage(user)) {
      return { reply: 'No tienes permisos para modificar tickets.' };
    }
    if (intent.args.field === 'priority') {
      const priority = getPriority(intent.args.value);
      if (!priority) return { reply: 'No pude determinar una prioridad válida: alta, media o baja.' };
      if (!intent.args.ticketId) {
        await savePendingClarification(user, { field: 'priority', value: priority });
        return { reply: 'Indícame el ID del ticket para cambiar su prioridad.' };
      }
      await clearPendingClarification(user.email);
      return prepareUpdate(intent.args.ticketId, user, 'priority', priority);
    }
    if (intent.args.field === 'status') {
      const status = getStatus(intent.args.value);
      if (!status) return { reply: 'No pude determinar un estado válido: abierto, en progreso o resuelto.' };
      if (!intent.args.ticketId) {
        await savePendingClarification(user, { field: 'status', value: status });
        return { reply: 'Indícame el ID del ticket para cambiar su estado.' };
      }
      await clearPendingClarification(user.email);
      return prepareUpdate(intent.args.ticketId, user, 'status', status);
    }
    const owner = refersToCurrentUser(intent.args.value) ? user.name : intent.args.value;
    if (!intent.args.ticketId) {
      await savePendingClarification(user, { field: 'owner', value: owner });
      return { reply: 'Indícame el ID del ticket para cambiar su responsable.' };
    }
    await clearPendingClarification(user.email);
    return prepareUpdate(intent.args.ticketId, user, 'owner', owner);
  }

  if (intent.name === 'bulk_update_tickets') {
    if (!canManage(user)) {
      return { reply: 'No tienes permisos para realizar acciones masivas.' };
    }

    const changes: { priority?: string; status?: string; owner?: string } = {};
    if (intent.args.newPriority) changes.priority = intent.args.newPriority;
    if (intent.args.newStatus) changes.status = intent.args.newStatus;
    if (intent.args.newOwner) {
      changes.owner = refersToCurrentUser(intent.args.newOwner)
        ? user.name
        : intent.args.newOwner;
    }
    if (Object.keys(changes).length === 0) {
      return { reply: 'Indica qué cambio deseas aplicar a los tickets seleccionados.' };
    }

    const tickets = (await visibleTickets(user)).filter(ticket => {
      if (intent.args.filterPriority && ticket.priority !== intent.args.filterPriority) return false;
      if (intent.args.filterStatus && ticket.status !== intent.args.filterStatus) return false;
      if (intent.args.filterCategory && ticket.category !== intent.args.filterCategory) return false;
      if (intent.args.ownerFilter === 'unassigned' && ticket.owner) return false;
      if (intent.args.ownerFilter === 'assigned' && !ticket.owner) return false;
      if (intent.args.filterOwner && ticket.owner !== intent.args.filterOwner) return false;
      return true;
    });
    if (tickets.length === 0) {
      return { reply: 'No encontré tickets que coincidan con esos filtros.' };
    }

    const ticketIds = tickets.map(ticket => ticket.id);
    const changeSummary = Object.entries(changes)
      .map(([field, value]) => `${field} = "${value}"`)
      .join(', ');
    return queueAction(
      user,
      { kind: 'bulk_update', ticketIds, changes },
      `Aplicar ${changeSummary} a ${ticketIds.length} tickets: ${ticketIds.map(id => `#${id}`).join(', ')}.`
    );
  }

  if (intent.name === 'summarize_ticket') {
    const ticket = await visibleTicket(intent.args.ticketId, user);
    return ticket
      ? {
          reply: describeTicket(ticket, user)
        }
      : { reply: `No encontré el ticket #${intent.args.ticketId}.` };
  }

  return { reply: overview(await visibleTickets(user), user) };
};

export const getAssistantHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = z.string().email().parse(req.query.email);
    const result = await query(
      `SELECT recent.id, recent.role, recent.message, recent.created_at,
              pending.id AS confirmation_id,
              pending.description AS confirmation_description
       FROM (
         SELECT id, role, message, pending_action_id, created_at
         FROM ai_chat_messages
         WHERE user_email = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100
       ) recent
       LEFT JOIN ai_pending_actions pending
         ON pending.id = recent.pending_action_id
        AND pending.expires_at > CURRENT_TIMESTAMP
       ORDER BY recent.created_at ASC, recent.id ASC`,
      [normalizeEmail(email)]
    );
    res.json(result.rows);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Correo inválido' });
      return;
    }
    next(error);
  }
};

export const confirmAssistantAction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { confirmationId, approved, user } = confirmSchema.parse(req.body);
    const result = await query(
      `DELETE FROM ai_pending_actions
       WHERE id = $1 AND user_email = $2 AND expires_at > CURRENT_TIMESTAMP
       RETURNING payload, description`,
      [confirmationId, normalizeEmail(user.email)]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'La confirmación expiró, ya fue usada o pertenece a otro usuario.' });
      return;
    }

    const pending = result.rows[0];
    if (!pending) {
      res.status(404).json({ error: 'La confirmación no está disponible.' });
      return;
    }
    await saveMessage(user.email, 'user', `${approved ? 'Confirmar' : 'Cancelar'}: ${pending.description}`);
    if (!approved) {
      await respond(res, user.email, {
        reply: `Acción cancelada. No realicé cambios.\n${pending.description}`
      });
      return;
    }

    const payload = pending.payload as PendingPayload;
    const response = payload.kind === 'update_ticket'
      ? await executeUpdate(payload, user)
      : payload.kind === 'bulk_update'
        ? await executeBulkUpdate(payload, user)
        : await executeCreation(payload, user);
    await respond(res, user.email, response);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Confirmación inválida' });
      return;
    }
    next(error);
  }
};

export const chatWithAssistant = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { message, user, context } = chatSchema.parse(req.body);
    const recentMessages = await recentConversation(user.email);
    await saveMessage(user.email, 'user', message);
    const routingMessage = context
      ? context.userInstruction?.trim() || 'Necesito el siguiente paso de diagnóstico.'
      : message;
    const ticketId = getTicketId(routingMessage) || context?.ticketId || null;
    let response: AssistantResponse | null = null;
    const userContext = { name: user.name, role: user.role };

    if (/^\s*(cancela(?:r)?|olvida(?:lo)?|no\s+importa)\s*$/i.test(routingMessage)) {
      await clearPendingClarification(user.email);
      response = { reply: 'Entendido. Cancelé la actualización pendiente y no realicé cambios.' };
    }

    if (!response && /^\s*#?\d+\s*$/i.test(routingMessage) && ticketId) {
      const pendingUpdate = await consumePendingClarification(user.email);
      if (pendingUpdate) {
        response = await prepareUpdate(
          ticketId,
          user,
          pendingUpdate.field,
          pendingUpdate.value
        );
      } else {
        response = {
          reply: `No tengo una actualización pendiente para el ticket #${ticketId}. Indícame qué deseas consultar o cambiar.`
        };
      }
    }

    if (!response) {
      const modelMessage = context
        ? [
            `El mensaje preparado corresponde al ticket #${context.ticketId}:`,
            context.preparedMessage,
            context.userInstruction?.trim()
              ? `Instrucción actual del usuario: ${context.userInstruction.trim()}`
              : 'El usuario solicita continuar con el diagnóstico recomendado.'
          ].join('\n')
        : routingMessage;
      const tickets = await visibleTickets(user);
      const modelResult = await interpretAssistantIntent(
        modelMessage,
        userContext,
        recentMessages,
        ticketContextFor(tickets, user)
      );

      if (modelResult.kind === 'answer') {
        response = { reply: modelResult.text };
      } else if (modelResult.kind === 'action') {
        const intent = context
          && modelResult.intent.name === 'update_ticket'
          && !modelResult.intent.args.ticketId
          ? {
              ...modelResult.intent,
              args: {
                ...modelResult.intent.args,
                ticketId: context.ticketId
              }
            } satisfies AssistantIntent
          : modelResult.intent;
        response = await handleGeminiIntent(intent, user);
      } else {
        response = {
          reply: 'No pude interpretar la solicitud porque Gemini no está disponible en este momento. No realicé cambios.'
        };
      }
    }

    const localBulkIntent = getLocalBulkIntent(routingMessage, user);
    if (localBulkIntent) {
      response = await handleGeminiIntent(localBulkIntent, user);
    }

    if (!response) {
      const requestedUpdate = getRequestedUpdate(routingMessage, user);
      const contextualUpdate = requestedUpdate;

      if (contextualUpdate && !canManage(user)) {
        response = { reply: 'No tienes permisos para modificar tickets.' };
      } else if (ticketId && contextualUpdate) {
        await clearPendingClarification(user.email);
        response = await prepareUpdate(
          ticketId,
          user,
          contextualUpdate.field,
          contextualUpdate.value
        );
      } else if (!ticketId && requestedUpdate) {
        const targetLabel = requestedUpdate.field === 'status'
          ? `el estado a "${updateValueLabel('status', requestedUpdate.value)}"`
          : requestedUpdate.field === 'priority'
            ? `la prioridad a "${updateValueLabel('priority', requestedUpdate.value)}"`
            : `el responsable a "${requestedUpdate.value}"`;
        await savePendingClarification(user, requestedUpdate);
        response = {
          reply: `Indícame el ID del ticket para cambiar ${targetLabel}.`
        };
      }
    }

    if (!response) {
      const readQuery = getReadTicketQuery(routingMessage);
      if (readQuery) {
        response = await handleReadTicketQuery(readQuery, user, recentMessages);
      }
    }

    if (
      !response
      && (
        (context && !context.userInstruction?.trim())
        || isSupportGuidanceRequest(routingMessage)
      )
    ) {
      const supportQuestion = context
        ? `${context.preparedMessage}\n\nInstrucción adicional: ${routingMessage}`
        : message;
      const answer = await answerSupportFollowUp(supportQuestion, userContext, []);
      response = {
        reply: answer || 'No pude generar un nuevo paso técnico porque el asistente de IA no está disponible en este momento. No realicé cambios en el ticket; inténtalo nuevamente en unos minutos.'
      };
    }

    if (!response) {
      const modelMessage = context
        ? `${routingMessage}\nEl ticket referido en el contexto es #${context.ticketId}.`
        : routingMessage;
      const modelResult = await interpretAssistantIntent(
        modelMessage,
        userContext,
        recentMessages,
        ticketContextFor(await visibleTickets(user), user)
      );
      if (modelResult.kind === 'answer') {
        response = { reply: modelResult.text };
      } else if (modelResult.kind === 'action') {
        const intent = context
          && modelResult.intent.name === 'update_ticket'
          && !modelResult.intent.args.ticketId
          ? {
              ...modelResult.intent,
              args: {
                ...modelResult.intent.args,
                ticketId: context.ticketId
              }
            } satisfies AssistantIntent
          : modelResult.intent;
        response = await handleGeminiIntent(intent, user);
      }
    }

    if (!response && context) {
      const supportQuestion = `${context.preparedMessage}\n\nInstrucción adicional: ${routingMessage}`;
      const answer = await answerSupportFollowUp(supportQuestion, userContext, []);
      response = {
        reply: answer || 'No pude generar un nuevo paso técnico porque el asistente de IA no está disponible en este momento. No realicé cambios en el ticket; inténtalo nuevamente en unos minutos.'
      };
    }

    if (!response && /\b(c[oó]mo|d[oó]nde)\b.*\b(crea|crear|creo)\b.*\bticket\b/i.test(routingMessage)) {
      response = {
        reply: user.role === 'customer'
          ? 'Puedes crear un ticket desde el botón "Nuevo Ticket" o pedírmelo aquí indicando la solicitud. Antes de crearlo te mostraré una confirmación.'
          : 'Puedes crear un ticket desde el botón "Nuevo Ticket" o pedírmelo aquí indicando el cliente y la solicitud. Antes de crearlo te mostraré una confirmación.'
      };
    }

    if (!response) {
      const bulkIntent = getLocalBulkIntent(routingMessage, user);
      if (bulkIntent) response = await handleGeminiIntent(bulkIntent, user);
    }

    if (!response && /\b(crea(?:r|me)?|cr[eé]ame|crees|nuevo)\b.*\bticket\b/i.test(routingMessage)) {
      const creation = getCreation(routingMessage, user);
      response = creation
        ? await queueAction(
            user,
            { kind: 'create_ticket', ...creation },
            `Crear un ticket para "${creation.customerName}": "${creation.requestText}".`
          )
        : {
            reply: user.role === 'customer'
              ? 'Claro. Indícame una descripción de la solicitud para preparar tu ticket.'
              : 'Claro. Indícame el nombre del cliente y una descripción de la solicitud para preparar el ticket.'
          };
    } else if (!response && ticketId && requestsExplicitAdministrativeUpdate(routingMessage, 'priority')) {
      const priority = getPriority(routingMessage);
      if (priority) response = await prepareUpdate(ticketId, user, 'priority', priority);
    } else if (!response && ticketId && requestsExplicitAdministrativeUpdate(routingMessage, 'status')) {
      const status = getStatus(routingMessage);
      if (status) response = await prepareUpdate(ticketId, user, 'status', status);
    } else if (!response && ticketId && /\b(asigna(?:r|me|melo|lo)?|as[ií]gna(?:me|melo|lo)|responsable|owner)\b/i.test(routingMessage)) {
      const owner = requestsSelfAssignment(routingMessage)
        ? user.name
        : getOwner(routingMessage);
      if (owner) response = await prepareUpdate(ticketId, user, 'owner', owner);
    } else if (!response && ticketId && /\b(estado|status)\b/i.test(routingMessage)) {
      const ticket = await visibleTicket(ticketId, user);
      response = ticket
        ? { reply: `El ticket #${ticket.id} está en estado "${updateValueLabel('status', ticket.status)}".` }
        : { reply: `No encontré el ticket #${ticketId}.` };
    } else if (!response && ticketId && /\b(prioridad|priority)\b/i.test(routingMessage)) {
      const ticket = await visibleTicket(ticketId, user);
      response = ticket
        ? { reply: `El ticket #${ticket.id} tiene prioridad "${updateValueLabel('priority', ticket.priority)}".` }
        : { reply: `No encontré el ticket #${ticketId}.` };
    } else if (!response && ticketId && /\b(responsable|owner|asignado)\b/i.test(routingMessage)) {
      const ticket = await visibleTicket(ticketId, user);
      response = ticket
        ? { reply: `El responsable del ticket #${ticket.id} es "${ticket.owner || 'sin asignar'}".` }
        : { reply: `No encontré el ticket #${ticketId}.` };
    } else if (!response && ticketId && /\b(resumen|resume|summar|detalle|explica)\b/i.test(routingMessage)) {
      const ticket = await visibleTicket(ticketId, user);
      response = ticket
        ? {
            reply: describeTicket(ticket, user)
          }
        : { reply: `No encontré el ticket #${ticketId}.` };
    } else if (!response && /\b(resumen|resume|dashboard|estado|carga|pendientes|tickets|ayuda|help)\b/i.test(routingMessage)) {
      response = { reply: overview(await visibleTickets(user), user) };
    }

    if (!response && /\b(hola|buenas|gracias|ok|okay|listo|adios|chao)\b/i.test(routingMessage)) {
      response = {
        reply: 'Hola. Puedo ayudarte a consultar, crear y actualizar tickets.'
      };
    }

    await respond(res, user.email, response || {
      reply: [
        'Puedo resumir tickets, revisar la carga y preparar acciones.',
        'Los cambios y la creación de tickets siempre requieren confirmación.'
      ].join('\n')
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.issues[0]?.message || 'Solicitud inválida' });
      return;
    }
    next(error);
  }
};
