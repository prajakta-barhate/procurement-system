import {
  PURCHASE_ORDER_ROLES,
  idParamsSchema,
  purchaseOrderCancelSchema,
  purchaseOrderCreateSchema,
  purchaseOrderListQuerySchema,
  purchaseOrderReceiveSchema,
} from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './purchase-orders.controller.js';

export const purchaseOrdersRouter = Router();

purchaseOrdersRouter.use(currentUser);

purchaseOrdersRouter.get('/', validate({ query: purchaseOrderListQuerySchema }), controller.list);
purchaseOrdersRouter.get('/:id', validate({ params: idParamsSchema }), controller.get);
// The requisition's status (APPROVED) is checked by its workflow, in the same transaction.
purchaseOrdersRouter.post(
  '/',
  requireRole(PURCHASE_ORDER_ROLES),
  validate({ body: purchaseOrderCreateSchema }),
  controller.create,
);
purchaseOrdersRouter.post(
  '/:id/receive',
  requireRole(PURCHASE_ORDER_ROLES),
  validate({ params: idParamsSchema, body: purchaseOrderReceiveSchema }),
  controller.receive,
);
purchaseOrdersRouter.post(
  '/:id/cancel',
  requireRole(PURCHASE_ORDER_ROLES),
  validate({ params: idParamsSchema, body: purchaseOrderCancelSchema }),
  controller.cancel,
);
