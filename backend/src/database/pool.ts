import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

export function connect(databaseUrl: string, max = 15): pg.Pool {
  const url = new URL(databaseUrl);
  const mode = url.searchParams.get('sslmode');
  url.searchParams.delete('sslmode');
  let ssl: false | pg.PoolConfig['ssl'] = mode === 'disable' ? false : { rejectUnauthorized: false }; // same as sslmode=require
  const ca = process.env.DATABASE_CA_CERT; // path to Supabase's CA file: enables full verification
  if (ssl && ca) ssl = { ca: readFileSync(ca, 'utf8') };
  const pool = new pg.Pool({ connectionString: url.toString(), ssl, max,
    statement_timeout: 10_000, idleTimeoutMillis: 300_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', (err) => console.error(JSON.stringify({ level: 'ERROR', msg: 'idle db client', err: err.message })));
  return pool;
}

// Applies SQL files in name order, once each, under an advisory lock.
export async function migrate(pool: pg.Pool): Promise<void> {
  const dir = new URL('../../migrations/', import.meta.url);
  const db = await pool.connect();
  try {
    await db.query('SELECT pg_advisory_lock(727274)');
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      const done = await db.query('SELECT 1 FROM schema_migrations WHERE version = $1', [name]);
      if (done.rowCount) continue;
      try {
        await db.query('BEGIN');
        await db.query(readFileSync(new URL(name, dir), 'utf8'));
        await db.query('INSERT INTO schema_migrations(version) VALUES ($1)', [name]);
        await db.query('COMMIT');
      } catch (err) {
        await db.query('ROLLBACK');
        throw new Error(`migration ${name}: ${(err as Error).message}`);
      }
    }
  } finally {
    await db.query('SELECT pg_advisory_unlock(727274)').catch(() => {});
    db.release();
  }
}
