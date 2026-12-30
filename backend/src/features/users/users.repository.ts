import type pg from 'pg';
import { oneRow } from '../../database/query.js';
import type { User } from './user.types.js';
import { nameFromEmail } from './user.utils.js';

const USER = 'id::text, email, name, role, photo_url';

export function usersRepository(db: pg.Pool) {
  const one = oneRow(db);

  return {
    userById: (id: string) => one<User>(`SELECT ${USER} FROM users WHERE id = $1::uuid`, [id]),
    upsertLogin: async (email: string, name: string, photo: string, uid: string, makeAdmin: boolean) => (await one<User>(`
      INSERT INTO users (email, name, photo_url, firebase_uid, role)
      VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5)
      ON CONFLICT (email) DO UPDATE SET
        firebase_uid = COALESCE(NULLIF($4, ''), users.firebase_uid),
        photo_url    = COALESCE(NULLIF($3, ''), users.photo_url),
        name         = CASE WHEN users.firebase_uid IS NULL AND $2 <> '' THEN $2 ELSE users.name END,
        role         = CASE WHEN $6::boolean THEN 'admin' ELSE users.role END
      RETURNING ${USER}`, [email, name, photo, uid, makeAdmin ? 'admin' : 'student', makeAdmin]))!,
    async ensureAdmins(emails: string[]) {
      for (const e of emails) {
        await db.query(`INSERT INTO users (email, name, role) VALUES ($1, $2, 'admin')
          ON CONFLICT (email) DO UPDATE SET role = 'admin'`, [e, nameFromEmail(e)]);
      }
    },
  };
}
