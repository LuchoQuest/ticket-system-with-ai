import type { Ticket, Comment, AuditLog } from '../types/ticket';
import type { AuthUser } from '../../features/auth/types';

const API_BASE = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : 'http://localhost:5000/api';

export const fetchTickets = async (): Promise<Ticket[]> => {
  const res = await fetch(`${API_BASE}/tickets`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to fetch tickets');
  }
  return res.json();
};

export const fetchTicketDetails = async (id: number): Promise<Ticket> => {
  const res = await fetch(`${API_BASE}/tickets/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to fetch ticket ${id}`);
  }
  return res.json();
};

export const createTicket = async (data: FormData): Promise<Ticket> => {
  const res = await fetch(`${API_BASE}/tickets`, {
    method: 'POST',
    body: data
  }).catch(() => {
    throw new Error('No se pudo conectar con el servidor. Verifica la conexión e inténtalo nuevamente.');
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'No fue posible crear el ticket. Inténtalo nuevamente.');
  }
  return res.json();
};

export const updateTicket = async (id: number, fields: Partial<Ticket>): Promise<Ticket> => {
  const res = await fetch(`${API_BASE}/tickets/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields)
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to update ticket ${id}`);
  }
  return res.json();
};

export const addComment = async (id: number, data: {
  author: string;
  text: string;
}): Promise<Comment> => {
  const res = await fetch(`${API_BASE}/tickets/${id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to add comment');
  }
  return res.json();
};

export const fetchAuditLogs = async (ticketId?: number): Promise<AuditLog[]> => {
  const url = ticketId
    ? `${API_BASE}/audit-logs?ticket_id=${ticketId}&limit=200`
    : `${API_BASE}/audit-logs?limit=200`;
  const res = await fetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to fetch audit logs');
  }
  return res.json();
};

export interface AssistantResponse {
  reply: string;
  action?: {
    type: string;
    ticketId?: number;
    ticketIds?: number[];
    field?: string;
    value?: string | null;
  };
  confirmation?: {
    id: string;
    description: string;
  };
  ticket?: Ticket;
}

export interface AssistantHistoryMessage {
  id: number;
  role: 'assistant' | 'user';
  message: string;
  created_at: string;
  confirmation_id?: string | null;
  confirmation_description?: string | null;
}

export interface AssistantMessageContext {
  source: 'recommended_step';
  ticketId: number;
  preparedMessage: string;
  userInstruction?: string;
}

export const sendAssistantMessage = async (
  message: string,
  user: AuthUser,
  context?: AssistantMessageContext
): Promise<AssistantResponse> => {
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, user, context })
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to chat with assistant');
  }
  return res.json();
};

export const fetchAssistantHistory = async (email: string): Promise<AssistantHistoryMessage[]> => {
  const res = await fetch(`${API_BASE}/ai/history?email=${encodeURIComponent(email)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to load assistant history');
  }
  return res.json();
};

export const confirmAssistantAction = async (
  confirmationId: string,
  approved: boolean,
  user: AuthUser
): Promise<AssistantResponse> => {
  const res = await fetch(`${API_BASE}/ai/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmationId, approved, user })
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to confirm assistant action');
  }
  return res.json();
};
