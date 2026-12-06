import {
  REQUISITION_CREATOR_ROLES,
  idParamsSchema,
  requisitionInputSchema,
  requisitionListQuerySchema,
} from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './requisitions.controller.js';

export const requisitionsRouter = Router();

requisitionsRouter.use(currentUser);

const withId = validate({ params: idParamsSchema });

requisitionsRouter.get('/', validate({ query: requisitionListQuerySchema }), controller.list);
requisitionsRouter.get('/:id', withId, controller.get);
requisitionsRouter.post(
  '/',
  requireRole(REQUISITION_CREATOR_ROLES),
  validate({ body: requisitionInputSchema }),
  controller.create,
);
// Ownership and status are checked in the service: only the requester may change their own.
requisitionsRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: requisitionInputSchema }),
  controller.update,
);
requisitionsRouter.post('/:id/submit', withId, controller.submit);
requisitionsRouter.post('/:id/cancel', withId, controller.cancel);
