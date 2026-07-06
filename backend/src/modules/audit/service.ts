import type { PoolClient } from 'pg';
import { query } from '../../database/index.js';

export interface AuditLogPayload {
  ticket_id: number | null;
  actor: string;
  action: string;
  field_changed?: string | null;
  old_value?: string | null;
  new_value?: string | null;
}

export const createAuditLog = async (
  payload: AuditLogPayload,
  client?: PoolClient
): Promise<void> => {
  const { ticket_id, actor, action, field_changed = null, old_value = null, new_value = null } = payload;
  const text = `INSERT INTO audit_logs (ticket_id, actor, action, field_changed, old_value, new_value)
                VALUES ($1, $2, $3, $4, $5, $6)`;
  const values = [ticket_id, actor, action, field_changed, old_value, new_value];
  if (client) {
    await client.query(text, values);
  } else {
    await query(text, values);
  }
};
