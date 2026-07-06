import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query } from '../../database/index.js';

const auditQuerySchema = z.object({
  ticket_id: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(200)
});

export const getAuditLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { ticket_id: ticketId, limit } = auditQuerySchema.parse(req.query);

    let sql: string;
    let params: unknown[];

    if (ticketId) {
      sql = `
        SELECT al.*, t.customer_name
        FROM audit_logs al
        LEFT JOIN tickets t ON al.ticket_id = t.id
        WHERE al.ticket_id = $1
        ORDER BY al.created_at DESC
        LIMIT $2
      `;
      params = [ticketId, limit];
    } else {
      sql = `
        SELECT al.*, t.customer_name
        FROM audit_logs al
        LEFT JOIN tickets t ON al.ticket_id = t.id
        ORDER BY al.created_at DESC
        LIMIT $1
      `;
      params = [limit];
    }

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.issues[0]?.message || 'Filtros inválidos' });
      return;
    }
    next(error);
  }
};
