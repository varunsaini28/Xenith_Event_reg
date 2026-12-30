import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import type { Deps } from '../../shared/deps.js';
import { eventsController } from './events.controller.js';

export function eventsRoutes(app: Express, deps: Deps, guards: Guards) {
  const { admin } = guards;
  const c = eventsController(deps);

  app.get('/events/current', c.current);
  app.patch('/events/:id', admin, jsonBody, c.update);
  app.patch('/events/:id/registration', admin, jsonBody, c.setRegistration);
}
