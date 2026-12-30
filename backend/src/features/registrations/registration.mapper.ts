import { decrypt } from '../../shared/crypto.js';
import type { Registration } from './registration.types.js';

// qr_token is only ever exposed through GET /qr/me
export const publicReg = ({ qr_token, ...rest }: Registration) => rest;

// Decrypts the sensitive columns after reading a row.
export function toReg(row: Registration): Registration {
  for (const f of ['phone', 'transaction_id'] as const) {
    try {
      row[f] = decrypt(row[f]);
    } catch (err) {
      console.error(JSON.stringify({ level: 'ERROR', msg: `failed to decrypt ${f}`, reg_id: row.id, err: (err as Error).message }));
    }
  }
  return row;
}
