// Builds the Express app. Read this first: each feature below lives in src/features/<name>.
import cors from 'cors';
import express from 'express';
import { healthRoutes } from './features/health/health.routes.js';
import { authRoutes } from './features/auth/auth.routes.js';
import { eventsRoutes } from './features/events/events.routes.js';
import { paymentsRoutes } from './features/payments/payments.routes.js';
import { registrationsRoutes } from './features/registrations/registrations.routes.js';
import { checkinRoutes } from './features/checkin/checkin.routes.js';
import { reportsRoutes } from './features/reports/reports.routes.js';
import { staffRoutes } from './features/staff/staff.routes.js';
import { authGuards } from './middleware/auth-guards.js';
import { onError, unknownRoute } from './middleware/errors.js';
import { requestContext } from './middleware/request-context.js';
import type { Deps } from './shared/deps.js';

export function createApp(deps: Deps) {
  const { cfg } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.set('strict routing', true);
  app.set('case sensitive routing', true);
  app.set('etag', false);
  if (cfg.trustProxy) app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(cors({
    origin: cfg.allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    credentials: true,
    maxAge: 300,
  }));
  const guards = authGuards(deps);
  healthRoutes(app, deps);
  authRoutes(app, deps, guards);
  eventsRoutes(app, deps, guards);
  paymentsRoutes(app, deps, guards);
  registrationsRoutes(app, deps, guards);
  checkinRoutes(app, deps, guards);
  reportsRoutes(app, deps, guards);
  staffRoutes(app, deps, guards);

  app.use(unknownRoute(app));
  app.use(onError);
  return app;
}
