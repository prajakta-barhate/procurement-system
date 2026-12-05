import type { Request } from 'express';
import { NotFoundError } from '../lib/errors.js';

export function notFound(req: Request): never {
  throw new NotFoundError(`No route for ${req.method} ${req.originalUrl}`);
}
