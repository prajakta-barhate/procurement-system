import { z } from 'zod';

export const USER_ID_HEADER = 'x-user-id';

export const userIdHeaderSchema = z.uuid({ error: 'x-user-id must be a user id (UUID)' });
