import {
  idParamsSchema,
  vendorInputSchema,
  vendorListQuerySchema,
  vendorUpdateSchema,
} from '@procurement/shared';
import type { Request, Response } from 'express';
import { validated } from '../../middleware/validate.js';
import * as service from './vendors.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await service.listVendors(validated(req, 'query', vendorListQuerySchema)));
}

export async function get(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.getVendor(id));
}

export async function create(req: Request, res: Response): Promise<void> {
  const vendor = await service.createVendor(validated(req, 'body', vendorInputSchema));
  res.status(201).json(vendor);
}

export async function update(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  res.json(await service.updateVendor(id, validated(req, 'body', vendorUpdateSchema)));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { id } = validated(req, 'params', idParamsSchema);
  await service.deleteVendor(id);
  res.status(204).end();
}
