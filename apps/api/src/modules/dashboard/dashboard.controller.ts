import { dashboardQuerySchema } from '@procurement/shared';
import type { Request, Response } from 'express';
import { validated } from '../../middleware/validate.js';
import * as service from './dashboard.service.js';

export async function summary(req: Request, res: Response): Promise<void> {
  res.json(await service.dashboardSummary(validated(req, 'query', dashboardQuerySchema)));
}
