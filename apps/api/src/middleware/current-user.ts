import { USER_ID_HEADER, userIdHeaderSchema } from '@procurement/shared';
import type { NextFunction, Request, Response } from 'express';
import { UnauthenticatedError } from '../lib/errors.js';
import { type AuthUser, findAuthUser } from '../modules/users/users.service.js';

export async function currentUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.get(USER_ID_HEADER);
  if (!header) {
    throw new UnauthenticatedError(`Missing ${USER_ID_HEADER} header`);
  }

  const parsed = userIdHeaderSchema.safeParse(header);
  if (!parsed.success) {
    throw new UnauthenticatedError(`${USER_ID_HEADER} is not a valid user id`);
  }

  const user = await findAuthUser(parsed.data);
  if (!user) {
    throw new UnauthenticatedError(`No user with id ${parsed.data}`);
  }

  req.currentUser = user;
  next();
}

export function requireCurrentUser(req: Request): AuthUser {
  if (!req.currentUser) {
    throw new UnauthenticatedError('This route needs the currentUser middleware');
  }
  return req.currentUser;
}
