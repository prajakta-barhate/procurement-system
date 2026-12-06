import { approvalInboxQuerySchema } from '@procurement/shared';
import type { Request, Response } from 'express';
import { requireCurrentUser } from '../../middleware/current-user.js';
import { validated } from '../../middleware/validate.js';
import * as service from './approvals.service.js';

export function rules(_req: Request, res: Response): void {
  res.json(service.approvalRules());
}

export async function inbox(req: Request, res: Response): Promise<void> {
  const query = validated(req, 'query', approvalInboxQuerySchema);
  res.json(await service.listInbox(query, requireCurrentUser(req)));
}
