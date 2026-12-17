import { z } from 'zod';

export const positiveIntParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const healthEchoBodySchema = z.object({
  message: z.string().trim().min(1, 'message is required').max(200),
});
