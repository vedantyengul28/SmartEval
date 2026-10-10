import app from './app.js';
import { env } from './config/env.js';
import pool from './config/db.js';

const port = env.PORT;

async function start() {
  try {
    const test = await pool.query('SELECT NOW() AS t');
    console.log(`[db] Connected · ${test.rows[0].t.toISOString()}`);
  } catch (err) {
    console.warn('[db] Could not connect to PostgreSQL on startup. Migrations & health checks will fail until the database is available.');
    console.warn(`[db] Config: host=${env.DATABASE.host} port=${env.DATABASE.port} db=${env.DATABASE.database} user=${env.DATABASE.user}`);
    console.warn(`[db] Error: ${err.message}`);
  }

  const server = app.listen(port, () => {
    console.log(`[server] SmartEval API listening on http://localhost:${port}`);
    console.log(`[server] Frontend URL: ${env.FRONTEND_URL}`);
    console.log(`[server] Mode: ${env.NODE_ENV}`);
  });

  const shutdown = (sig) => {
    console.log(`[server] ${sig} received — closing server`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
