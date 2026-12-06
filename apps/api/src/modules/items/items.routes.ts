import {
  MASTER_DATA_DELETE_ROLES,
  MASTER_DATA_MANAGER_ROLES,
  idParamsSchema,
  itemInputSchema,
  itemListQuerySchema,
  itemUpdateSchema,
} from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './items.controller.js';

export const itemsRouter = Router();

itemsRouter.use(currentUser);

itemsRouter.get('/', validate({ query: itemListQuerySchema }), controller.list);
itemsRouter.get('/:id', validate({ params: idParamsSchema }), controller.get);
itemsRouter.post(
  '/',
  requireRole(MASTER_DATA_MANAGER_ROLES),
  validate({ body: itemInputSchema }),
  controller.create,
);
itemsRouter.patch(
  '/:id',
  requireRole(MASTER_DATA_MANAGER_ROLES),
  validate({ params: idParamsSchema, body: itemUpdateSchema }),
  controller.update,
);
itemsRouter.delete(
  '/:id',
  requireRole(MASTER_DATA_DELETE_ROLES),
  validate({ params: idParamsSchema }),
  controller.remove,
);
