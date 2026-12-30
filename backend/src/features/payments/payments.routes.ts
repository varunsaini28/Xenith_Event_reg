import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import { limit } from '../../middleware/rate-limit.js';
import type { Deps } from '../../shared/deps.js';
import { paymentsController } from './payments.controller.js';

export function paymentsRoutes(app: Express, deps: Deps, guards: Guards) {
  const { signedIn, admin } = guards;
  const c = paymentsController(deps);

  app.post('/payments/upload-url', signedIn, limit(30), jsonBody, c.uploadUrl);
  app.get('/payments/:id/view-url', admin, c.viewUrl);
}
