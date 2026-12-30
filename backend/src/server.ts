import 'dotenv/config';
import { loadConfig } from './config/env.js';
import { initCrypto } from './shared/crypto.js';
import { connect, migrate } from './database/pool.js';
import { createRepositories } from './database/repositories.js';
import { supabaseStorage } from './integrations/supabase-storage.js';
import { firebaseVerifier } from './integrations/firebase.js';
import { sessions } from './features/auth/session.js';
import { createApp } from './app.js';

const log = (msg: string, extra: object = {}) => console.log(JSON.stringify({ level: 'INFO', msg, ...extra }));

try {
  const cfg = loadConfig();
  initCrypto(cfg.encryptionKey);
  const pool = connect(cfg.databaseUrl, cfg.dbPoolMax);
  await migrate(pool);
  log('database ready');
  const repos = createRepositories(pool);
  await repos.users.ensureAdmins(cfg.bootstrapAdmins);
  const storage = supabaseStorage(cfg);
  await storage.ensureBucket();

  const app = createApp({
    cfg, repos, storage,
    sessions: sessions(cfg.jwtSecret, cfg.sessionTtlSeconds),
    verifyFirebase: firebaseVerifier(cfg.firebaseProjectId),
  });
  const server = app.listen(cfg.port, (err?: Error) => {
    if (err) throw err;
    log('listening', { port: cfg.port, env: cfg.env });
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 65_000; // reuse scanner connections; longer than typical proxy idle timeouts

  const stop = () => {
    log('shutting down');
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 15_000).unref();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (err) {
  console.error(JSON.stringify({ level: 'ERROR', msg: 'fatal', err: (err as Error).message }));
  process.exit(1);
}
