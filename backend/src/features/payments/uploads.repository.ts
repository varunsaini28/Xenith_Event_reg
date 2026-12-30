import type pg from 'pg';
import { oneRow } from '../../database/query.js';

export function uploadsRepository(db: pg.Pool) {
  const one = oneRow(db);

  return {
    recordUpload: (key: string, userId: string, type: string, size: number) => db.query(
      'INSERT INTO uploads (key, user_id, content_type, size) VALUES ($1, $2::uuid, $3, $4)', [key, userId, type, size]),
    uploadOwnedBy: async (key: string, userId: string) => !!(await one('SELECT 1 FROM uploads WHERE key = $1 AND user_id = $2::uuid', [key, userId])),
    deleteUpload: (key: string) => db.query('DELETE FROM uploads WHERE key = $1', [key]),
  };
}
