import type pg from 'pg';
import { oneRow } from '../../database/query.js';
import type { EventRow } from './event.types.js';

const EVENT = 'id::text, name, description, date, venue, price, registration_open, payment_info';

export function eventsRepository(db: pg.Pool) {
  const one = oneRow(db);

  return {
    currentEvent: () => one<EventRow>(`SELECT ${EVENT} FROM events ORDER BY created_at LIMIT 1`),
    eventById: (id: string) => one<EventRow>(`SELECT ${EVENT} FROM events WHERE id = $1::uuid`, [id]),
    saveEvent: (e: EventRow) => one<EventRow>(`UPDATE events SET name=$2, description=$3, date=$4, venue=$5, price=$6, payment_info=$7, updated_at=now()
      WHERE id = $1::uuid RETURNING ${EVENT}`, [e.id, e.name, e.description, e.date, e.venue, e.price, e.payment_info]),
    setRegistrationOpen: (id: string, open: boolean) => one<EventRow>(
      `UPDATE events SET registration_open=$2, updated_at=now() WHERE id = $1::uuid RETURNING ${EVENT}`, [id, open]),
  };
}
