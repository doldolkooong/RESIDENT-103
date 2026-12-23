import { z } from 'zod';

const envSchema = z.object({
  VITE_APP_NAME: z.string().default('RESIDENT-103'),
  VITE_API_MODE: z.enum(['mock', 'real']).default('mock'),
  VITE_API_BASE_URL: z.string().default('/api'),
  VITE_API_TIMEOUT: z.coerce.number().int().positive().default(10000),
});

export const env = envSchema.parse(import.meta.env);
