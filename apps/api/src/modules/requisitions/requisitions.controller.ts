import {
  approveInputSchema,
  idParamsSchema,
  rejectInputSchema,
  requisitionInputSchema,
  requisitionListQuerySchema,
} from '@procurement/shared';
import type { Request, Response } from 'express';
import { requireCurrentUser } from '../../middleware/current-user.js';
import { validated } from '../../middleware/validate.js';
import * as service from './requisitions.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  const query = validated(req, 'query', requisitionListQuerySchema);
  res.json(await service.listRequisitions(query));
}

export async function get(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.getRequisition(id, requireCurrentUser(req)));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = validated(req, 'body', requisitionInputSchema);
  res.status(201).json(await service.createRequisition(input, requireCurrentUser(req)));
}

export async function update(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  const input = validated(req, 'body', requisitionInputSchema);
  res.json(await service.updateRequisition(id, input, requireCurrentUser(req)));
}

export async function submit(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.submitRequisition(id, requireCurrentUser(req)));
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.cancelRequisition(id, requireCurrentUser(req)));
}

export async function approve(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  const input = validated(req, 'body', approveInputSchema);
  res.json(await service.approveRequisition(id, input, requireCurrentUser(req)));
}

export async function reject(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  const input = validated(req, 'body', rejectInputSchema);
  res.json(await service.rejectRequisition(id, input, requireCurrentUser(req)));
}
