import type { Deps } from '../../shared/deps.js';
import type { Request, Response } from 'express';
import { badRequest, notFound, validation } from '../../shared/errors.js';
import { charCount, fields, pathId } from '../../shared/validation.js';

const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export function eventsController({ repos }: Deps) {
  return {
    async current(req: Request, res: Response) {
      const ev = await repos.events.currentEvent();
      if (!ev) throw notFound('No event is set up yet.');
      res.json(ev);
    },

    // Partial update: only the keys present in the body change.
    async update(req: Request, res: Response) {
      const id = pathId(req);
      const ev = await repos.events.eventById(id);
      if (!ev) throw notFound('Event not found.');
      const body = req.body;
      const errs: Record<string, string> = {};
      const text = (key: 'name' | 'venue' | 'description' | 'payment_info', max: number, msg: string, nullable?: boolean) => {
        if (!Object.hasOwn(body, key)) return;
        const v = body[key];
        if (nullable && v === null) return void (ev[key as 'description'] = null);
        const s = typeof v === 'string' ? v.trim() : null;
        if (s === null || (!nullable && !s) || charCount(s) > max) return void (errs[key] = msg);
        ev[key] = (s || null) as string;
      };
      text('name', 80, 'The event needs a name (max 80 characters).');
      text('venue', 120, 'Where is it happening? (max 120 characters)');
      text('description', 1000, 'Too long (max 1000 characters).', true);
      text('payment_info', 500, 'Too long (max 500 characters).', true);
      if (Object.hasOwn(body, 'date')) {
        const s = typeof body.date === 'string' ? body.date.trim() : '';
        if (RFC3339.test(s) && !Number.isNaN(Date.parse(s))) ev.date = new Date(s);
        else errs.date = 'Pick a date and start time.';
      }
      if (Object.hasOwn(body, 'price')) {
        const p = body.price;
        if (p === null) { /* unchanged */ } else if (typeof p === 'number' && Number.isInteger(p) && p >= 0 && p <= 1_000_000) ev.price = p;
        else errs.price = 'Whole rupees, 0 or more (0 makes it free).';
      }
      if (Object.keys(errs).length) throw validation(errs);
      res.json(await repos.events.saveEvent(ev));
    },

    async setRegistration(req: Request, res: Response) {
      const id = pathId(req);
      const { registration_open } = fields(req.body, { registration_open: 'boolean' });
      if (registration_open === null) throw badRequest('registration_open is required.');
      const ev = await repos.events.setRegistrationOpen(id, registration_open);
      if (!ev) throw notFound('Event not found.');
      res.json(ev);
    },
  };
}
