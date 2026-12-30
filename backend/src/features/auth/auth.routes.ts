import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import { limit } from '../../middleware/rate-limit.js';
import type { Deps } from '../../shared/deps.js';
import { authController } from './auth.controller.js';

export function authRoutes(app: Express, deps: Deps, guards: Guards) {
  const { signedIn } = guards;
  const c = authController(deps);

  app.post('/auth/login', limit(20), jsonBody, c.login);
  app.get('/auth/me', signedIn, c.me);
  app.post('/auth/logout', signedIn, c.logout);
}
