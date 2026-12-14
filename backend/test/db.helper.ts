import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';

/**
 * Set TEST_DATABASE_URL (e.g. postgres://smart:smart@localhost:5432/smart_orders) to run the
 * suites against PostgreSQL. Each call creates an empty schema so test files never share data.
 */
export async function freshDatabaseUrl(): Promise<string | undefined> {
  const base = process.env.TEST_DATABASE_URL;
  if (!base) return undefined;
  const schema = `t_${randomBytes(6).toString('hex')}`;
  const admin = new Pool({ connectionString: base, max: 1 });
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
  } finally {
    await admin.end();
  }
  const url = new URL(base);
  url.searchParams.set('options', `-c search_path=${schema}`);
  return url.toString();
}
