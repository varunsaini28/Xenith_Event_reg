import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import { limit } from '../../middleware/rate-limit.js';
import type { Deps } from '../../shared/deps.js';
import { registrationsController } from './registrations.controller.js';

export function registrationsRoutes(app: Express, deps: Deps, guards: Guards) {
  const { signedIn, student, admin } = guards;
  const c = registrationsController(deps);

  app.post('/registrations', student, limit(5), jsonBody, c.create);
  app.get('/registrations/me', signedIn, limit(15), c.mine); // keep above /:id
  app.get('/registrations', admin, c.list);
  app.post('/registrations/bulk-approve', admin, c.bulkApprove);
  app.get('/registrations/:id', admin, c.get);
  app.patch('/registrations/:id/approve', admin, c.approve);
  app.patch('/registrations/:id/reject', admin, jsonBody, c.reject);
  app.delete('/registrations/:id', admin, c.remove);
}
