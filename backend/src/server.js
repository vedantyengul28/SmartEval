import app from './app.js';
import { env } from './config/env.js';
import pool from './config/db.js';
import { resumeStuckJobs } from './services/bulkProcessor.js';

const port = env.PORT;

async function start() {
  let dbUp = false;
  try {
    const test = await pool.query('SELECT NOW() AS t');
    console.log(`[db] Connected · ${test.rows[0].t.toISOString()}`);
    dbUp = true;
  } catch (err) {
    console.warn('[db] Could not connect to PostgreSQL on startup. Migrations & health checks will fail until the database is available.');
    console.warn(`[db] Config: host=${env.DATABASE.host} port=${env.DATABASE.port} db=${env.DATABASE.database} user=${env.DATABASE.user}`);
    console.warn(`[db] Error: ${err.message}`);
  }

  // A bulk job runs in-process and fire-and-forget, so an abrupt restart can
  // leave it stuck in 'Processing'. Sweep those up once the database is up so
  // no uploaded answer sheet is ever abandoned half-processed. Non-blocking:
  // the server starts serving immediately while recovery runs in the
  // background, and a failure here never prevents startup.
  if (dbUp) {
    resumeStuckJobs()
      .then((r) => {
        if (r.candidates) console.log(`[bulk] Resumed ${r.resumed}/${r.candidates} interrupted job(s).`);
      })
      .catch((err) => console.warn(`[bulk] Startup recovery failed: ${err.message}`));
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
