import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import { limit } from '../../middleware/rate-limit.js';
import type { Deps } from '../../shared/deps.js';
import { checkinController } from './checkin.controller.js';

export function checkinRoutes(app: Express, deps: Deps, guards: Guards) {
  const { signedIn, staff } = guards;
  const c = checkinController(deps);

  app.get('/qr/me', signedIn, limit(10), c.mine);
  app.post('/scan', staff, jsonBody, c.scan);
  app.get('/scan/stats', staff, c.stats);
}
