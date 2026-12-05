import { z } from 'zod';
import { roleSchema } from '../enums.js';

export const userSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: roleSchema,
  department: z.object({
    id: z.uuid(),
    code: z.string(),
    name: z.string(),
  }),
});

export type UserSummary = z.infer<typeof userSummarySchema>;
