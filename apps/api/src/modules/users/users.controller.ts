import type { Request, Response } from 'express';
import { NotFoundError } from '../../lib/errors.js';
import { requireCurrentUser } from '../../middleware/current-user.js';
import { getUserSummary, listUsers } from './users.service.js';

export async function list(_req: Request, res: Response): Promise<void> {
  res.json(await listUsers());
}

export async function me(req: Request, res: Response): Promise<void> {
  const { id } = requireCurrentUser(req);
  const user = await getUserSummary(id);
  if (!user) {
    throw new NotFoundError(`No user with id ${id}`);
  }
  res.json(user);
}
