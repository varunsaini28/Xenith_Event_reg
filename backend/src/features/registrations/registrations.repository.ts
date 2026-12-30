import type pg from 'pg';
import { oneRow } from '../../database/query.js';
import { oneRegistration, REG_COLUMNS } from './registration.query.js';
import { toReg } from './registration.mapper.js';
import type { NewRegistration, Registration } from './registration.types.js';
import { encrypt } from '../../shared/crypto.js';
import { ApiError, validation } from '../../shared/errors.js';
import type { Args } from '../../database/query.js';

type Filter = { eventId: string; status?: string; checkedIn?: boolean; search?: string };

export function registrationsRepository(db: pg.Pool) {
  const one = oneRow(db);
  const reg = oneRegistration(db);

  return {
    regById: (id: string) => reg(`SELECT ${REG_COLUMNS} FROM registrations WHERE id = $1::uuid`, [id]),
    regByUser: (userId: string, eventId: string) => reg(`SELECT ${REG_COLUMNS} FROM registrations WHERE user_id = $1::uuid AND event_id = $2::uuid`, [userId, eventId]),

    async submitRegistration(r: NewRegistration) {
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const existing = await one<{ id: string; status: string; payment_s3_key: string }>(`SELECT id::text, status, payment_s3_key FROM registrations
          WHERE user_id = $1::uuid AND event_id = $2::uuid FOR UPDATE`, [r.userId, r.eventId], client);
        const data = [r.name, r.regNumber, encrypt(r.phone), r.stayType, encrypt(r.transactionId), r.referral, r.key];
        let created: Registration | null;
        if (!existing) {
          created = await reg(`INSERT INTO registrations
            (name, reg_number, phone, stay_type, transaction_id, referral, payment_s3_key, user_id, event_id, email)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8::uuid, $9::uuid, $10) RETURNING ${REG_COLUMNS}`,
          [...data, r.userId, r.eventId, r.email], client);
        } else {
          if (existing.status !== 'REJECTED') throw new ApiError(409, 'ALREADY_REGISTERED', 'You have already registered for this event.');
          if (existing.payment_s3_key === r.key) throw validation({ payment_s3_key: 'Upload a new screenshot to resubmit.' });
          created = await reg(`UPDATE registrations SET name=$1, reg_number=$2, phone=$3, stay_type=$4, transaction_id=$5,
            referral=$6, payment_s3_key=$7, status='PENDING', reject_reason=NULL, qr_token=NULL,
            checked_in=false, checked_in_at=NULL, updated_at=now() WHERE id = $8::uuid RETURNING ${REG_COLUMNS}`,
          [...data, existing.id], client);
        }
        await client.query('UPDATE users SET name = $2 WHERE id = $1::uuid', [r.userId, r.name]);
        await client.query('COMMIT');
        return { created: created!, oldKey: existing?.payment_s3_key };
      } catch (e) {
        const err = e as { code?: string; constraint?: string };
        await client.query('ROLLBACK').catch(() => {});
        if (err.code === '23505') {
          if (err.constraint === 'registrations_reg_number_active') {
            throw new ApiError(409, 'ALREADY_REGISTERED', 'This registration number is already registered.');
          }
          if (err.constraint === 'registrations_payment_key_key') throw validation({ payment_s3_key: 'Upload a new screenshot to resubmit.' });
          if (err.constraint === 'registrations_user_event_key') {
            throw new ApiError(409, 'ALREADY_REGISTERED', 'You have already registered for this event.');
          }
        }
        throw err;
      } finally {
        client.release();
      }
    },

    // Search happens after decryption, so phone and transaction id are searchable too.
    async listRegistrations({ eventId, status, checkedIn, search }: Filter) {
      const args: Args = [eventId];
      let where = 'event_id = $1::uuid';
      if (status) where += ` AND status = $${args.push(status)}`;
      if (checkedIn !== undefined) where += ` AND checked_in = $${args.push(checkedIn)}`;
      const { rows } = await db.query<Registration>(`SELECT ${REG_COLUMNS} FROM registrations WHERE ${where} ORDER BY created_at DESC, id`, args);
      const all = rows.map(toReg);
      if (!search) return all;
      const needle = search.toLowerCase();
      return all.filter((r) => (['name', 'email', 'reg_number', 'phone', 'transaction_id', 'referral'] as const)
        .some((f) => r[f].toLowerCase().includes(needle)));
    },

    approve: (id: string, token: string) => reg(`UPDATE registrations SET status='APPROVED', reject_reason=NULL,
      qr_token = COALESCE(qr_token, $2), updated_at=now() WHERE id = $1::uuid RETURNING ${REG_COLUMNS}`, [id, token]),
    bulkApprove: async (eventId: string) => (await db.query(`UPDATE registrations SET status='APPROVED', reject_reason=NULL,
      qr_token = COALESCE(qr_token, gen_random_uuid()::text), updated_at=now()
      WHERE event_id = $1::uuid AND status = 'PENDING'`, [eventId])).rowCount ?? 0,
    reject: (id: string, reason: string) => reg(`UPDATE registrations SET status='REJECTED', reject_reason=$2, qr_token=NULL, updated_at=now()
      WHERE id = $1::uuid AND checked_in = false RETURNING ${REG_COLUMNS}`, [id, reason]),
    deleteRegistration: (id: string) => one<{ payment_s3_key: string }>('DELETE FROM registrations WHERE id = $1::uuid RETURNING payment_s3_key', [id]),
  };
}
