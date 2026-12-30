import type pg from 'pg';
import { oneRow } from '../../database/query.js';
import type { Stats } from './report.types.js';

export function reportsRepository(db: pg.Pool) {
  const one = oneRow(db);

  return {
    adminStats: async (eventId: string) => (await one<Stats>(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE status = 'PENDING')::int AS pending,
      count(*) FILTER (WHERE status = 'APPROVED')::int AS approved,
      count(*) FILTER (WHERE status = 'REJECTED')::int AS rejected,
      count(*) FILTER (WHERE checked_in)::int AS checked_in
      FROM registrations WHERE event_id = $1::uuid`, [eventId]))!,
  };
}
