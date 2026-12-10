/**
 * Restart-safety test for the offline bulk pipeline (spec §9 / scenario 18).
 *
 * Proves that a job left mid-flight by a crash or an application restart is
 * picked up again by `resumeStuckJobs()` on the next start, and that resuming
 * never duplicates the pages that were already stored — a job stuck in
 * `Processing` is closed out with a useful error instead of hanging forever.
 *
 * The AI service is deliberately NOT required: the interrupted file points at a
 * path that does not exist, so the resumed run fails deterministically when it
 * reads the scan (an honest OCR failure). No text is ever fabricated to paper
 * over it, and the original file row is preserved.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';
import { resumeStuckJobs } from '../src/services/bulkProcessor.js';

const RUN = Date.now();
const TEACHER_EMAIL = `restart-teacher-${RUN}@smarteval.test`;
const PASSWORD = 'restarttest1234';

// A path that does not exist, used to force a real (not simulated) read failure.
const MISSING_FILE = path.resolve(process.cwd(), 'uploads0', 'bulk', `missing-${RUN}.pdf`);

let server;
let baseUrl;
let teacherId;
let stuckJobId;
let stuckFileId;
let healthyJobId;
let healthyFileId;

async function request(method, p, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${p}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json };
}

/** Insert a bulk job row directly, simulating the state a crash leaves behind. */
async function insertJob({ status }) {
  const job = await one(
    `INSERT INTO bulk_jobs
       (teacher_id, assessment_id, file_name, stored_name, stored_path, mime_type, size_bytes, status)
     VALUES ($1, NULL, $2, $3, $4, 'application/pdf', 1024, $5::bulk_job_status)
     RETURNING id`,
    [teacherId, `interrupted-${RUN}.pdf`, `interrupted-${RUN}.pdf`, MISSING_FILE, status]
  );
  const file = await one(
    `INSERT INTO bulk_job_files
       (job_id, original_name, stored_name, stored_path, mime_type, size_bytes, status)
     VALUES ($1, $2, $3, $4, 'application/pdf', 1024, $5::bulk_file_status)
     RETURNING id`,
    [job.id, `interrupted-${RUN}.pdf`, `interrupted-${RUN}.pdf`, MISSING_FILE, status]
  );
  return { jobId: job.id, fileId: file.id };
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const teacher = await request('POST', '/api/auth/register', {
    body: { name: 'Restart Test Teacher', email: TEACHER_EMAIL, password: PASSWORD, role: 'teacher' },
  });
  assert.equal(teacher.status, 201, JSON.stringify(teacher.body));
  teacherId = teacher.body.data.user.id;

  // A job interrupted mid-run: the job is Processing and its only file was left
  // in Processing when the process died. One raw page was already persisted.
  const stuck = await insertJob({ status: 'Processing' });
  stuckJobId = stuck.jobId;
  stuckFileId = stuck.fileId;
  await query(
    `INSERT INTO bulk_pages (job_id, file_id, page_number, ocr_text, ocr_confidence, status)
     VALUES ($1, $2, 1, 'Roll No 21BCS0001', 0.9, 'Pending')`,
    [stuckJobId, stuckFileId]
  );

  // A job whose file already finished is NOT interrupted and must be left alone.
  const healthy = await insertJob({ status: 'Processing' });
  healthyJobId = healthy.jobId;
  healthyFileId = healthy.fileId;
  await query("UPDATE bulk_job_files SET status = 'Completed' WHERE id = $1", [healthyFileId]);
});

after(async () => {
  if (stuckJobId) await query('DELETE FROM bulk_jobs WHERE id = $1', [stuckJobId]);
  if (healthyJobId) await query('DELETE FROM bulk_jobs WHERE id = $1', [healthyJobId]);
  await query('DELETE FROM users WHERE email = $1', [TEACHER_EMAIL]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('the recovery sweep is disabled when auto-OCR is off', async () => {
  const previous = process.env.AI_AUTO_OCR;
  process.env.AI_AUTO_OCR = 'false';
  try {
    const result = await resumeStuckJobs();
    assert.equal(result.resumed, 0);
  } finally {
    process.env.AI_AUTO_OCR = previous;
  }
});

test('an interrupted job is resumed and closed out without duplicating pages', async () => {
  const before = await one('SELECT COUNT(*)::int AS n FROM bulk_pages WHERE job_id = $1', [stuckJobId]);
  assert.equal(before.n, 1);

  const previousOcr = process.env.AI_AUTO_OCR;
  const previousEval = process.env.AI_AUTO_EVAL;
  process.env.AI_AUTO_OCR = 'true';
  process.env.AI_AUTO_EVAL = 'false';
  let result;
  try {
    result = await resumeStuckJobs();
  } finally {
    process.env.AI_AUTO_OCR = previousOcr;
    process.env.AI_AUTO_EVAL = previousEval;
  }

  // Our stuck job was among the candidates and was actually re-run.
  assert.ok(result.candidates >= 1, `expected at least one candidate, got ${JSON.stringify(result)}`);
  assert.ok(result.resumed >= 1, `expected at least one resumed job, got ${JSON.stringify(result)}`);

  const job = await one('SELECT status, failed_pages FROM bulk_jobs WHERE id = $1', [stuckJobId]);
  assert.notEqual(job.status, 'Processing', 'the job must not be left stuck in Processing');
  assert.equal(job.status, 'Failed', 'a job that produced no pages stays Failed');

  const file = await one('SELECT status, error FROM bulk_job_files WHERE id = $1', [stuckFileId]);
  assert.equal(file.status, 'Failed');
  assert.ok(file.error && file.error.length > 0, 'the failure must carry a useful message');

  // No page was fabricated or duplicated by the resumed run.
  const after = await one('SELECT COUNT(*)::int AS n FROM bulk_pages WHERE job_id = $1', [stuckJobId]);
  assert.equal(after.n, 1);

  // The failure is recorded in the manual-review queue for staff.
  const ex = await one(
    "SELECT COUNT(*)::int AS n FROM bulk_exceptions WHERE job_id = $1 AND type = 'OCR Failure'",
    [stuckJobId]
  );
  assert.ok(ex.n >= 1, 'an OCR Failure exception must be raised');
});

test('a job whose file already finished is left untouched', async () => {
  const previous = process.env.AI_AUTO_OCR;
  process.env.AI_AUTO_OCR = 'true';
  try {
    await resumeStuckJobs();
  } finally {
    process.env.AI_AUTO_OCR = previous;
  }
  const job = await one('SELECT status FROM bulk_jobs WHERE id = $1', [healthyJobId]);
  assert.equal(job.status, 'Processing', 'a job with no interrupted file must not be re-run');
  const file = await one('SELECT status FROM bulk_job_files WHERE id = $1', [healthyFileId]);
  assert.equal(file.status, 'Completed');
});
