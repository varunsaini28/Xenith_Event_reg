import type { Request, Response } from 'express';
import type { Deps } from '../../shared/deps.js';
import { ApiError, invalidState, notFound } from '../../shared/errors.js';
import { fields, isCollegeEmail, pathId } from '../../shared/validation.js';

export function staffController({ cfg, repos }: Deps) {
  return {
    listStaff: async (req: Request, res: Response) => res.json(await repos.staff.listStaff()),

    async addStaff(req: Request, res: Response) {
      const body = fields(req.body, { email: 'string', role: 'string' });
      const email = body.email.trim().toLowerCase();
      if (!isCollegeEmail(email, cfg.collegeDomain)) {
        throw new ApiError(400, 'INVALID_DOMAIN', `Must be an @${cfg.collegeDomain} email.`);
      }
      res.status(201).json(await repos.staff.addStaff(email, body.role === 'admin' ? 'admin' : 'volunteer'));
    },

    async removeStaff(req: Request, res: Response) {
      const id = pathId(req);
      if (id === req.user.id) throw invalidState("You can't remove yourself.");
      if (!(await repos.staff.removeStaff(id))) throw notFound('Staff member not found.');
      res.status(204).end();
    },
  };
}
