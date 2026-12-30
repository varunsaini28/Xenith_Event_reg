import type { Express } from 'express';
import type { Deps } from '../../shared/deps.js';
import { ApiError } from '../../shared/errors.js';

export function healthRoutes(app: Express, { repos }: Deps) {
  app.get('/healthz', async (req, res) => {
    try {
      await repos.ping();
    } catch {
      throw new ApiError(503, 'UNKNOWN_ERROR', 'database unavailable');
    }
    res.json({ status: 'ok' });
  });
}
