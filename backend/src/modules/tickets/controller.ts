import { promises as fs } from 'fs';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../database/index.js';
import { validateImageFile } from '../../shared/files/image.js';
import { createAuditLog } from '../audit/service.js';
import { classifyTicket, classifyTicketWithImage } from '../assistant/service.js';

type TicketRow = {
  id: number;
  title: string;
  customer_name: string;
  request_text: string;
  attachment_url: string | null;
  status: 'open' | 'in_progress' | 'resolved';
  category: 'Finance' | 'Legal' | 'Procurement' | 'Operations';
  priority: 'High' | 'Medium' | 'Low';
  summary: string;
  next_step: string | null;
  owner: string | null;
  created_at: Date;
  updated_at: Date;
};

const createTicketSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  customer_name: z.string().trim().min(1, 'Customer name is required').max(255),
  request_text: z.string().trim().min(1, 'Request text is required').max(10000),
  attachment_url: z.union([
    z.literal(''),
    z.string()
      .trim()
      .max(2048, 'Attachment URL is too long')
      .url('Invalid URL format')
      .refine(value => {
        const protocol = new URL(value).protocol;
        return protocol === 'http:' || protocol === 'https:';
      }, 'Attachment URL must use HTTP or HTTPS')
  ]).optional()
});

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
  owner: z.string().trim().max(255).optional().nullable(),
  category: z.enum(['Finance', 'Legal', 'Procurement', 'Operations']).optional(),
  priority: z.enum(['High', 'Medium', 'Low']).optional()
}).refine(value => Object.keys(value).length > 0, 'At least one field is required');

const createCommentSchema = z.object({
  author: z.string().trim().min(1, 'Author is required').max(255),
  text: z.string().trim().min(1, 'Comment text is required').max(5000)
});

const ticketIdSchema = z.coerce.number().int().positive();
const systemActor = 'Sistema';
const actionNames: Record<string, string> = {
  status: 'status_changed',
  owner: 'owner_assigned',
  category: 'category_changed',
  priority: 'priority_changed'
};

const parseTicketId = (value: unknown) => ticketIdSchema.safeParse(value);

const sendValidationError = (res: Response, error: z.ZodError) => {
  res.status(400).json({ error: error.issues[0]?.message || 'Invalid input data' });
};

export const getTickets = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await query<TicketRow>('SELECT * FROM tickets ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

export const createTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const uploadedFile = req.file;
  try {
    const { title, customer_name, request_text, attachment_url } = createTicketSchema.parse(req.body);
    const providedAttachmentUrl = attachment_url || null;

    if (uploadedFile && providedAttachmentUrl) {
      await fs.unlink(uploadedFile.path).catch(() => undefined);
      res.status(400).json({ error: 'Adjunta una imagen o una URL, no ambas.' });
      return;
    }

    let attachmentUrl: string | null = providedAttachmentUrl;
    let classification;

    if (uploadedFile) {
      await validateImageFile(uploadedFile.path, uploadedFile.mimetype);
      attachmentUrl = `${req.protocol}://${req.get('host')}/uploads/${uploadedFile.filename}`;
      classification = await classifyTicketWithImage(
        title,
        request_text,
        uploadedFile.path,
        uploadedFile.mimetype
      );
    } else {
      classification = await classifyTicket(title, request_text);
    }

    const ticket = await withTransaction(async client => {
      const result = await client.query<TicketRow>(
        `INSERT INTO tickets (title, customer_name, request_text, attachment_url, category, priority, summary, next_step)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          title,
          customer_name,
          request_text,
          attachmentUrl,
          classification.category,
          classification.priority,
          classification.summary,
          classification.next_step
        ]
      );
      const created = result.rows[0];
      if (!created) throw new Error('Ticket creation returned no data');
      await createAuditLog({
        ticket_id: created.id,
        actor: customer_name,
        action: 'ticket_created',
        new_value: `Ticket #${created.id} "${title}" creado por "${customer_name}"`
      }, client);
      await createAuditLog({
        ticket_id: created.id,
        actor: systemActor,
        action: 'ai_classified',
        field_changed: 'category / priority / summary / next_step',
        new_value: `Categoría: ${classification.category} | Prioridad: ${classification.priority}${
          uploadedFile ? ' | Imagen analizada por IA' : ''
        } | Paso siguiente: ${classification.next_step}`
      }, client);
      return created;
    });

    res.status(201).json(ticket);
  } catch (error) {
    if (uploadedFile) await fs.unlink(uploadedFile.path).catch(() => undefined);
    if (error instanceof z.ZodError) {
      sendValidationError(res, error);
      return;
    }
    next(error);
  }
};

export const getTicketById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsedId = parseTicketId(req.params.id);
    if (!parsedId.success) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const ticketResult = await query<TicketRow>('SELECT * FROM tickets WHERE id = $1', [parsedId.data]);
    const ticket = ticketResult.rows[0];
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const commentsResult = await query(
      'SELECT * FROM comments WHERE ticket_id = $1 ORDER BY created_at ASC',
      [parsedId.data]
    );
    res.json({ ...ticket, comments: commentsResult.rows });
  } catch (error) {
    next(error);
  }
};

export const updateTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsedId = parseTicketId(req.params.id);
    if (!parsedId.success) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const fields = updateTicketSchema.parse(req.body);
    const updated = await withTransaction(async client => {
      const currentResult = await client.query<TicketRow>(
        'SELECT * FROM tickets WHERE id = $1 FOR UPDATE',
        [parsedId.data]
      );
      const current = currentResult.rows[0];
      if (!current) return null;
      const values = {
        status: fields.status ?? current.status,
        owner: fields.owner !== undefined ? fields.owner : current.owner,
        category: fields.category ?? current.category,
        priority: fields.priority ?? current.priority
      };
      const result = await client.query<TicketRow>(
        `UPDATE tickets
         SET status = $1, owner = $2, category = $3, priority = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $5
         RETURNING *`,
        [values.status, values.owner, values.category, values.priority, parsedId.data]
      );
      const changes = (Object.keys(fields) as Array<keyof typeof fields>)
        .filter(field => fields[field] !== current[field])
        .map(field => ({
          field,
          oldValue: current[field] === undefined ? null : String(current[field] ?? ''),
          newValue: values[field] === undefined ? null : String(values[field] ?? '')
        }));
      const actor = values.owner || current.owner || systemActor;
      for (const change of changes) {
        await createAuditLog({
          ticket_id: parsedId.data,
          actor,
          action: actionNames[change.field] || 'field_updated',
          field_changed: change.field,
          old_value: change.oldValue,
          new_value: change.newValue
        }, client);
      }
      return result.rows[0] || null;
    });
    if (!updated) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    res.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      sendValidationError(res, error);
      return;
    }
    next(error);
  }
};

export const addComment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const parsedId = parseTicketId(req.params.id);
    if (!parsedId.success) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const { author, text } = createCommentSchema.parse(req.body);
    const comment = await withTransaction(async client => {
      const ticket = await client.query('SELECT id FROM tickets WHERE id = $1 FOR UPDATE', [parsedId.data]);
      if (!ticket.rows[0]) return null;
      const result = await client.query(
        `INSERT INTO comments (ticket_id, author, text)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [parsedId.data, author, text]
      );
      await createAuditLog({
        ticket_id: parsedId.data,
        actor: author,
        action: 'comment_added',
        new_value: text.length > 120 ? `${text.slice(0, 120)}…` : text
      }, client);
      return result.rows[0] || null;
    });
    if (!comment) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    res.status(201).json(comment);
  } catch (error) {
    if (error instanceof z.ZodError) {
      sendValidationError(res, error);
      return;
    }
    next(error);
  }
};
