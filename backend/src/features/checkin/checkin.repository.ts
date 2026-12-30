import type pg from 'pg';
import { oneRegistration, REG_COLUMNS } from '../registrations/registration.query.js';

export function checkinRepository(db: pg.Pool) {
  const reg = oneRegistration(db);

  return {
    // One atomic UPDATE, so a ticket works once even if two volunteers scan together.
    checkIn: (token: string) => reg(`UPDATE registrations SET checked_in = true, checked_in_at = now(), updated_at = now()
      WHERE qr_token = $1 AND status = 'APPROVED' AND checked_in = false RETURNING ${REG_COLUMNS}`, [token]),
    regByToken: (token: string) => reg(`SELECT ${REG_COLUMNS} FROM registrations WHERE qr_token = $1`, [token]),

  };
}
