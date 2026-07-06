export interface AuditLog {
  id: number;
  ticket_id: number | null;
  actor: string;
  action: string;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
  customer_name: string | null;
}

export interface Comment {
  id: number;
  ticket_id: number;
  author: string;
  text: string;
  created_at: string;
}

export interface Ticket {
  id: number;
  title: string;
  customer_name: string;
  request_text: string;
  attachment_url?: string;
  status: string;
  category: string;
  priority: string;
  summary: string;
  next_step: string | null;
  owner?: string | null;
  created_at: string;
  updated_at: string;
  comments?: Comment[];
}
