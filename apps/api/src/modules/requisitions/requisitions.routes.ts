import {
  APPROVER_ROLES,
  REQUISITION_CREATOR_ROLES,
  approveInputSchema,
  idParamsSchema,
  rejectInputSchema,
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
// Which approver may act at which step (and not on their own) is checked by the workflow.
requisitionsRouter.post(
  '/:id/approve',
  requireRole(APPROVER_ROLES),
  validate({ params: idParamsSchema, body: approveInputSchema }),
  controller.approve,
);
requisitionsRouter.post(
  '/:id/reject',
  requireRole(APPROVER_ROLES),
  validate({ params: idParamsSchema, body: rejectInputSchema }),
  controller.reject,
);
