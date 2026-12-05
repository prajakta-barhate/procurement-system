import { ROLE_LABELS, type Role, hasRole } from '@procurement/shared';
import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../lib/errors.js';
import { requireCurrentUser } from './current-user.js';

export function requireRole(allowed: readonly Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { role } = requireCurrentUser(req);
    if (!hasRole(role, allowed)) {
      const names = allowed.map((r) => ROLE_LABELS[r]).join(' or ');
      throw new ForbiddenError(`Only ${names} can do this`);
    }
    next();
  };
}
