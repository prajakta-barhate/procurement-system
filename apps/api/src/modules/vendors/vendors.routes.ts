import {
  VENDOR_DELETE_ROLES,
  VENDOR_MANAGER_ROLES,
  idParamsSchema,
  vendorInputSchema,
  vendorListQuerySchema,
  vendorUpdateSchema,
} from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './vendors.controller.js';

export const vendorsRouter = Router();

vendorsRouter.use(currentUser);

vendorsRouter.get('/', validate({ query: vendorListQuerySchema }), controller.list);
vendorsRouter.get('/:id', validate({ params: idParamsSchema }), controller.get);
vendorsRouter.post(
  '/',
  requireRole(VENDOR_MANAGER_ROLES),
  validate({ body: vendorInputSchema }),
  controller.create,
);
vendorsRouter.patch(
  '/:id',
  requireRole(VENDOR_MANAGER_ROLES),
  validate({ params: idParamsSchema, body: vendorUpdateSchema }),
  controller.update,
);
vendorsRouter.delete(
  '/:id',
  requireRole(VENDOR_DELETE_ROLES),
  validate({ params: idParamsSchema }),
  controller.remove,
);
