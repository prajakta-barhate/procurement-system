import {
  idParamsSchema,
  purchaseOrderCancelSchema,
  purchaseOrderCreateSchema,
  purchaseOrderListQuerySchema,
  purchaseOrderReceiveSchema,
} from '@procurement/shared';
import type { Request, Response } from 'express';
import { requireCurrentUser } from '../../middleware/current-user.js';
import { validated } from '../../middleware/validate.js';
import * as service from './purchase-orders.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  const query = validated(req, 'query', purchaseOrderListQuerySchema);
  res.json(await service.listPurchaseOrders(query));
}

export async function get(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.getPurchaseOrder(id, requireCurrentUser(req)));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = validated(req, 'body', purchaseOrderCreateSchema);
  res.status(201).json(await service.createPurchaseOrder(input, requireCurrentUser(req)));
}

export async function receive(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  const input = validated(req, 'body', purchaseOrderReceiveSchema);
  res.json(await service.receivePurchaseOrder(id, input, requireCurrentUser(req)));
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  const input = validated(req, 'body', purchaseOrderCancelSchema);
  res.json(await service.cancelPurchaseOrder(id, input, requireCurrentUser(req)));
}
