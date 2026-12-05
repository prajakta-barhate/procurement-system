import type { ErrorResponse } from '@procurement/shared';
import type { NextFunction, Request, Response } from 'express';
import { AppError, ConflictError, ValidationError } from '../lib/errors.js';
import { isUniqueViolation } from '../lib/prisma-errors.js';

function isMalformedJson(err: unknown): boolean {
  return (
    typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed'
  );
}

function toAppError(err: unknown): AppError | undefined {
  if (err instanceof AppError) return err;
  if (isMalformedJson(err)) return new ValidationError('Request body is not valid JSON');
  // Fallback for unique constraints a service did not translate itself.
  if (isUniqueViolation(err))
    return new ConflictError('A record with these details already exists');
  return undefined;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const appError = toAppError(err);
  if (appError) {
    res.status(appError.status).json(appError.toResponse());
    return;
  }

  req.log.error({ err }, 'Unhandled error');
  const body: ErrorResponse = {
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  };
  res.status(500).json(body);
}
