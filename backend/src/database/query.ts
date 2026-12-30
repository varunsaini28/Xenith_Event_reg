import type pg from 'pg';

export type Args = unknown[];

/** Returns a helper that runs a query and gives back the first row, or null. */
export const oneRow = (db: pg.Pool) =>
  async <T extends pg.QueryResultRow>(sql: string, args: Args = [], client: pg.Pool | pg.PoolClient = db): Promise<T | null> =>
    (await client.query<T>(sql, args)).rows[0] ?? null;
