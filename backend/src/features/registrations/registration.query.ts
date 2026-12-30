import type pg from 'pg';
import { oneRow, type Args } from '../../database/query.js';
import { toReg } from './registration.mapper.js';
import type { Registration } from './registration.types.js';

export const REG_COLUMNS = `id::text, user_id::text, event_id::text, name, email, reg_number, phone, stay_type, transaction_id,
  referral, payment_s3_key, status, reject_reason, qr_token, checked_in, checked_in_at, created_at, updated_at`;

/** Runs a query that returns one registration, already decrypted. */
export const oneRegistration = (db: pg.Pool) => {
  const one = oneRow(db);
  return async (sql: string, args: Args, client?: pg.PoolClient) => {
    const row = await one<Registration>(sql, args, client);
    return row && toReg(row);
  };
};
