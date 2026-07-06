import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

export const query = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> => pool.query<T>(text, params);

export const withTransaction = async <T>(
  operation: (client: PoolClient) => Promise<T>
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const createTables = async () => {
  const client = await pool.connect();
  try {
    const checkUuid = await client.query(`
      SELECT data_type FROM information_schema.columns 
      WHERE table_name = 'tickets' AND column_name = 'id';
    `);
    
    if (checkUuid.rows.length > 0 && checkUuid.rows[0].data_type === 'uuid') {
      throw new Error('La columna tickets.id usa UUID y requiere una migración manual segura.');
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS tickets (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL DEFAULT 'Solicitud sin titulo',
        customer_name VARCHAR(255) NOT NULL,
        request_text TEXT NOT NULL,
        attachment_url TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'open',
        category VARCHAR(50) NOT NULL DEFAULT 'Operations',
        priority VARCHAR(50) NOT NULL DEFAULT 'Medium',
        summary TEXT NOT NULL,
        next_step TEXT,
        owner VARCHAR(255),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS title VARCHAR(255) NOT NULL DEFAULT 'Solicitud sin titulo';
    `);

    await client.query(`
      ALTER TABLE tickets
      ADD COLUMN IF NOT EXISTS next_step TEXT;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS comments (
        id SERIAL PRIMARY KEY,
        ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        author VARCHAR(255) NOT NULL,
        text TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
        actor VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        field_changed VARCHAR(100),
        old_value TEXT,
        new_value TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_chat_messages (
        id SERIAL PRIMARY KEY,
        user_email VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
        message TEXT NOT NULL,
        pending_action_id UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      ALTER TABLE ai_chat_messages
      ADD COLUMN IF NOT EXISTS pending_action_id UUID;
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_user
      ON ai_chat_messages (user_email, created_at);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_pending_actions (
        id UUID PRIMARY KEY,
        user_email VARCHAR(255) NOT NULL,
        action_type VARCHAR(50) NOT NULL,
        payload JSONB NOT NULL,
        description TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL
      );
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_comments_ticket_id ON comments (ticket_id);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_ticket_id ON audit_logs (ticket_id, created_at DESC);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_pending_actions_user ON ai_pending_actions (user_email, expires_at);');
  } finally {
    client.release();
  }
};

export const initDb = async () => {
  let retries = 5;
  while (retries > 0) {
    try {
      await createTables();
      break;
    } catch (err) {
      retries -= 1;
      if (retries === 0) throw err;
      await new Promise(res => setTimeout(res, 2000));
    }
  }
};
