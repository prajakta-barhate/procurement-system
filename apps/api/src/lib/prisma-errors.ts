import { Prisma } from '../generated/prisma/client.js';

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
