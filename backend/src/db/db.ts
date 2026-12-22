import pg from 'pg';
import { config } from '../config.js';

// Return BIGINT and NUMERIC as JS numbers. Amounts here are PKR and stay far below 2^53.
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));
// Keep DATE columns as 'YYYY-MM-DD' strings instead of shifting them through local time zones.
pg.types.setTypeParser(1082, (v) => v);

const needsSsl =
  /sslmode=require|supabase\.(co|com)|neon\.tech/.test(config.databaseUrl) ||
  process.env.DATABASE_SSL === 'true';

// Hosted Postgres (Supabase, Neon, Render) uses SSL. The driver reads sslmode=require in the URL as
// "verify the certificate fully", which fails on these providers' certificates, so the URL's sslmode
// is dropped and SSL is set here instead: encrypted, without strict certificate checks.
const connectionString = config.databaseUrl.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');

export const pool = new pg.Pool({
  connectionString,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  // Serverless instances each hold their own pool, so keep it small there.
  max: process.env.VERCEL ? 3 : 10,
});

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await pool.query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends pg.QueryResultRow = any>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function transaction<T>(
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
