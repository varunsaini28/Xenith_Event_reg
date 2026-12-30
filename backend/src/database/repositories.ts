// The one place that wires every feature's repository to the database.
import type pg from 'pg';
import { checkinRepository } from '../features/checkin/checkin.repository.js';
import { eventsRepository } from '../features/events/events.repository.js';
import { uploadsRepository } from '../features/payments/uploads.repository.js';
import { registrationsRepository } from '../features/registrations/registrations.repository.js';
import { reportsRepository } from '../features/reports/reports.repository.js';
import { staffRepository } from '../features/staff/staff.repository.js';
import { usersRepository } from '../features/users/users.repository.js';

export function createRepositories(db: pg.Pool) {
  return {
    ping: () => db.query('SELECT 1'),
    users: usersRepository(db),
    staff: staffRepository(db),
    events: eventsRepository(db),
    uploads: uploadsRepository(db),
    registrations: registrationsRepository(db),
    checkin: checkinRepository(db),
    reports: reportsRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
