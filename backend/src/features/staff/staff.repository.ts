import type pg from 'pg';
import { oneRow } from '../../database/query.js';
import { invalidState } from '../../shared/errors.js';
import type { Role } from '../users/user.types.js';
import { nameFromEmail } from '../users/user.utils.js';
import type { Volunteer } from './staff.types.js';

export function staffRepository(db: pg.Pool) {
  const one = oneRow(db);

  return {
    listStaff: async () => (await db.query<Volunteer>(`SELECT id::text, email, name, role, created_at FROM users
      WHERE role IN ('volunteer', 'admin') ORDER BY role, email`)).rows,
    async addStaff(email: string, role: Role) {
      const row = await one<Volunteer>(`INSERT INTO users (email, name, role) VALUES ($1, $2, $3)
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        WHERE users.role = 'student' OR (users.role = 'volunteer' AND EXCLUDED.role = 'admin')
        RETURNING id::text, email, name, role, created_at`, [email, nameFromEmail(email), role]);
      if (!row) throw invalidState(`${email} is already on the staff.`);
      return row;
    },
    removeStaff: async (id: string) => ((await db.query(
      `UPDATE users SET role = 'student' WHERE id = $1::uuid AND role IN ('volunteer', 'admin')`, [id])).rowCount ?? 0) > 0,
  };
}
