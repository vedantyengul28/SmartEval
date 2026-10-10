import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool, { query } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'migrations');

async function ensureMigrationTable() {
  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
}

async function appliedVersions() {
  const rows = await query('SELECT version FROM schema_migrations ORDER BY version');
  return new Set(rows.rows.map((r) => r.version));
}

export async function runMigrations() {
  await ensureMigrationTable();
  const applied = await appliedVersions();
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  let appliedCount = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    console.log(`[migrate] Applying ${file}…`);
    await query(sql);
    await query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    appliedCount++;
  }
  console.log(`[migrate] Done. ${appliedCount} migration(s) applied; ${files.length} total.`);
  return { appliedCount, total: files.length };
}

if (process.argv[1]?.includes('migrate.js')) {
  runMigrations()
    .then(() => pool.end())
    .catch((err) => {
      console.error('[migrate] Failed:', err);
      process.exit(1);
    });
}

export default runMigrations;
