import { APPROVER_ROLES, approvalInboxQuerySchema } from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './approvals.controller.js';

export const approvalsRouter = Router();

approvalsRouter.use(currentUser);

// Anyone may read the rules: requesters see who will approve what they raise.
approvalsRouter.get('/rules', controller.rules);

approvalsRouter.get(
  '/inbox',
  requireRole(APPROVER_ROLES),
  validate({ query: approvalInboxQuerySchema }),
  controller.inbox,
);
