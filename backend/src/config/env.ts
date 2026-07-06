import 'dotenv/config';
import { z } from 'zod';

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_ASSISTANT_MODEL: z.string().default('gemini-2.5-flash')
});

export const env = environmentSchema.parse(process.env);
