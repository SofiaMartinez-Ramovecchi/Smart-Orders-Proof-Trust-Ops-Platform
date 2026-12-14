import { Pool } from 'pg';
import { MIGRATIONS } from './migrations';

export const PG_POOL = Symbol('PG_POOL');

/** `DATABASE_URL` set → PostgreSQL; unset → in-memory stores (local demo, tests). */
export const databaseUrl = () => process.env.DATABASE_URL?.trim() || undefined;

export function createPool(url: string) {
  return new Pool({ connectionString: url, max: Number(process.env.DATABASE_POOL_MAX ?? 10) });
}

/**
 * Applies pending migrations inside one transaction, under an advisory lock so two
 * instances booting at once never race.
 */
export async function migrate(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(727274)');
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set((await client.query<{ id: string }>('SELECT id FROM schema_migrations')).rows.map((r) => r.id));
    const applied: string[] = [];
    for (const m of MIGRATIONS) {
      if (done.has(m.id)) continue;
      await client.query(m.sql);
      await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id]);
      applied.push(m.id);
    }
    await client.query('COMMIT');
    return applied;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
