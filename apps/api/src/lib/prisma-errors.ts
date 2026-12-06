import { Prisma } from '../generated/prisma/client.js';
import { type AppError, ConflictError } from './errors.js';

/** True when a write failed because a unique constraint already holds the value. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/** True when an update or delete matched no row (e.g. its `where` filtered it out). */
export function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

/** Error `details` in the same shape as a validation error, so forms can show it on the field. */
export function fieldErrorDetails(field: string, message: string) {
  return { formErrors: [], fieldErrors: { [field]: [message] } };
}

/** A 409 shown on one form field, e.g. "Item code ITM-001 is already in use". */
export function fieldConflict(field: string, message: string): ConflictError {
  return new ConflictError(message, fieldErrorDetails(field, message));
}

interface WriteErrorMapping {
  /** Error to throw when a unique constraint is violated (e.g. a taken code). */
  onUnique?: (() => AppError) | undefined;
  /** Error to throw when the row to change does not exist (or is soft-deleted). */
  onNotFound?: (() => AppError) | undefined;
}

/** Runs a Prisma write and turns its unique and missing-row errors into API errors (409, 404). */
export async function withWriteErrors<T>(
  write: Promise<T>,
  mapping: WriteErrorMapping,
): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (mapping.onUnique && isUniqueViolation(error)) throw mapping.onUnique();
    if (mapping.onNotFound && isRecordNotFound(error)) throw mapping.onNotFound();
    throw error;
  }
}
