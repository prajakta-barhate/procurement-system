import { Router } from 'express';
import { currentUser } from '../../middleware/current-user.js';
import * as controller from './users.controller.js';

export const usersRouter = Router();

// Public: feeds the demo user switcher, which runs before anyone is "signed in".
usersRouter.get('/', controller.list);
usersRouter.get('/me', currentUser, controller.me);
