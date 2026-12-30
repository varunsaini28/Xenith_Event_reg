import type { Express } from 'express';
import type { Guards } from '../../middleware/auth-guards.js';
import type { Deps } from '../../shared/deps.js';
import { reportsController } from './reports.controller.js';

export function reportsRoutes(app: Express, deps: Deps, guards: Guards) {
  const { admin } = guards;
  const c = reportsController(deps);

  app.get('/admin/stats', admin, c.stats);
  app.get('/admin/export', admin, c.exportCsv);
}
