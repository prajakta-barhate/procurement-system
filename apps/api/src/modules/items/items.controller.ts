import {
  idParamsSchema,
  itemInputSchema,
  itemListQuerySchema,
  itemUpdateSchema,
} from '@procurement/shared';
import type { Request, Response } from 'express';
import { validated } from '../../middleware/validate.js';
import * as service from './items.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await service.listItems(validated(req, 'query', itemListQuerySchema)));
}

export async function get(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.getItem(id));
}

export async function create(req: Request, res: Response): Promise<void> {
  const item = await service.createItem(validated(req, 'body', itemInputSchema));
  res.status(201).json(item);
}

export async function update(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.updateItem(id, validated(req, 'body', itemUpdateSchema)));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  await service.deleteItem(id);
  res.status(204).end();
}
