import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

const pool = new Pool(env.DATABASE);

pool.on('error', (err) => {
  console.error('[db] Unexpected error on idle client', err.message);
});

export async function query(text, params = []) {
  const start = Date.now();
  const res = await pool.query(text, params);
  if (env.NODE_ENV === 'development') {
    const ms = Date.now() - start;
    if (ms > 50) console.debug(`[db] ${res.rowCount} rows · ${ms}ms · ${text.slice(0, 80).replace(/\s+/g, ' ')}`);
  }
  return res;
}

export async function one(text, params = []) {
  const res = await query(text, params);
  return res.rows[0] ?? null;
}

export async function many(text, params = []) {
  const res = await query(text, params);
  return res.rows;
}

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn({
      query: (t, p = []) => client.query(t, p),
      one: async (t, p = []) => (await client.query(t, p)).rows[0] ?? null,
      many: async (t, p = []) => (await client.query(t, p)).rows,
    });
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export default pool;
