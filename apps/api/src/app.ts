import express, { type Express } from 'express';
import { httpLogger } from './lib/http-logger.js';
import { serveWebApp } from './lib/web-app.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { approvalsRouter } from './modules/approvals/approvals.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { purchaseOrdersRouter } from './modules/purchase-orders/purchase-orders.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { itemsRouter } from './modules/items/items.routes.js';
import { requisitionsRouter } from './modules/requisitions/requisitions.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { vendorsRouter } from './modules/vendors/vendors.routes.js';

interface AppOptions {
  /** Built web app to serve next to the API (production). */
  webDistDir?: string | undefined;
}

export function createApp({ webDistDir }: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');

  app.use(httpLogger);
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/vendors', vendorsRouter);
  app.use('/api/items', itemsRouter);
  app.use('/api/requisitions', requisitionsRouter);
  app.use('/api/approvals', approvalsRouter);
  app.use('/api/purchase-orders', purchaseOrdersRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api', notFound);

  if (webDistDir) {
    serveWebApp(app, webDistDir);
  }
  app.use(notFound);

  app.use(errorHandler);
  return app;
}
