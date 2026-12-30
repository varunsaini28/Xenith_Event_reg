// Everything a feature needs, passed in from server.ts (or from the tests).
import type { Config } from '../config/env.js';
import type { Repositories } from '../database/repositories.js';
import type { Sessions } from '../features/auth/session.js';
import type { Identity } from '../integrations/firebase.js';
import type { Storage } from '../integrations/storage.types.js';

export interface Deps {
  cfg: Config;
  repos: Repositories;
  storage: Storage;
  sessions: Sessions;
  verifyFirebase: ((idToken: string) => Promise<Identity>) | null;
}
