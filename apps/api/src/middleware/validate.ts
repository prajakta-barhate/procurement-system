import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { ValidationError } from '../lib/errors.js';

interface RequestSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

type Part = keyof RequestSchemas;
const PARTS: readonly Part[] = ['params', 'query', 'body'];

const PART_LABELS: Record<Part, string> = {
  params: 'URL',
  query: 'query string',
  body: 'request body',
};

function parsePart(part: Part, schema: z.ZodType, value: unknown): unknown {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(`Invalid ${PART_LABELS[part]}`, z.flattenError(result.error));
  }
  return result.data;
}

/**
 * Parses the request with shared schemas and replaces body, query and params with the parsed
 * (typed, normalised) values. Controllers can then read them with `validated()`.
 */
export function validate(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const parsed = parsePart(part, schema, req[part]);
      // Express 5 exposes req.query through a getter, so it is redefined rather than assigned.
      Object.defineProperty(req, part, { value: parsed, writable: true, enumerable: true });
    }
    next();
  };
}

/** Typed access to a request part that `validate()` already parsed with the same schema. */
export function validated<T extends z.ZodType>(req: Request, part: Part, _schema: T): z.output<T> {
  return req[part] as z.output<T>;
}
