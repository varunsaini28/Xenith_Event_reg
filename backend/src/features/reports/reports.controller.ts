import type { Request, Response } from 'express';
import type { Deps } from '../../shared/deps.js';
import { validation } from '../../shared/errors.js';
import { query } from '../../shared/validation.js';
import { csvCell, csvSafe, time } from './csv.js';

export function reportsController({ repos }: Deps) {
  return {
    async stats(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      res.json(await repos.reports.adminStats(ev.id));
    },

    async exportCsv(req: Request, res: Response) {
      const ev = (await repos.events.currentEvent())!;
      const status = query(req, 'status');
      if (!['', 'ALL', 'PENDING', 'APPROVED', 'REJECTED'].includes(status)) throw validation({ status: 'Unknown status.' });
      const regs = await repos.registrations.listRegistrations({ eventId: ev.id, status: status === 'ALL' ? '' : status });
      const rows = [
        ['id', 'name', 'email', 'reg_number', 'phone', 'stay_type', 'transaction_id', 'referral', 'status', 'checked_in', 'checked_in_at', 'created_at'],
        ...regs.map((g) => [g.id, csvSafe(g.name), g.email, g.reg_number, g.phone, g.stay_type, csvSafe(g.transaction_id),
          csvSafe(g.referral), g.status, String(g.checked_in), time(g.checked_in_at), time(g.created_at)]),
      ];
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', 'attachment; filename="xenith-registrations.csv"');
      res.send(rows.map((r) => r.map(csvCell).join(',') + '\r\n').join(''));
    },
  };
}
