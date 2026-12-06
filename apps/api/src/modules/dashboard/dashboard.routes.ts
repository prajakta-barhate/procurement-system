import { dashboardQuerySchema } from '@procurement/shared';
import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.use(currentUser);

// Every role may read the dashboard: the figures are company-wide or per department.
dashboardRouter.get('/summary', validate({ query: dashboardQuerySchema }), controller.summary);
