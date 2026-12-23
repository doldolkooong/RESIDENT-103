import { z } from 'zod';
import { gameErrorCodes } from './contract';

const responseMetaSchema = z.object({
  request_id: z.string().uuid(),
});

export function successEnvelopeSchema<T>(schema: z.ZodType<T>) {
  return z.object({
    success: z.literal(true),
    data: schema,
    meta: responseMetaSchema,
  });
}

export const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.enum(gameErrorCodes),
    message: z.string().min(1),
  }),
  meta: responseMetaSchema,
});
