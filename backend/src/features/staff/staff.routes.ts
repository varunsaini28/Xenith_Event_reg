import type { Express, Request, Response } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import { jsonBody } from '../../middleware/json-body.js';
import type { Deps } from '../../shared/deps.js';
import { staffController } from './staff.controller.js';

export function staffRoutes(app: Express, deps: Deps, guards: Guards) {
  const { admin } = guards;
  const c = staffController(deps);

  app.get('/admin/volunteers', admin, c.listStaff);
  app.post('/admin/volunteers', admin, jsonBody, c.addStaff);
  app.delete('/admin/volunteers/:id', admin, async (req: Request, res: Response) => {
    await c.removeStaff(req, res);
    guards.forgetStaff(); // removed volunteers lose scan access at once
  });
}
