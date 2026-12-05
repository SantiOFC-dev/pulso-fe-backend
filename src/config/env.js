import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3021),
  PUBLIC_SITE_URL: z.string().url().default('http://localhost:4321'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatorio'),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  TRUST_PROXY: z.string().default('loopback'),
  CORS_ORIGINS: z.string().default('http://localhost:4321'),
  LOG_LEVEL: z.string().default('info')
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuración inválida:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const env = parsed.data;
export const corsOrigins = env.CORS_ORIGINS.split(',').map(v => v.trim()).filter(Boolean);
