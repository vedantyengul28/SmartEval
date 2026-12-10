/**
 * Regression tests for the teacher-registration fix and the newly added
 * teacher-portal endpoints.
 *
 * They run against the real Express app and the real PostgreSQL database and
 * cover:
 *   - PART 1: role is never trusted blindly — a teacher signup persists a
 *     TEACHER (not a student), ADMIN escalation is rejected by validation, and
 *     a role mismatch on login is refused.
 *   - PART 9: GET /api/analytics returns real, teacher-scoped data.
 *   - PART 8: the bulk answer-sheet processing routes exist, are teacher-only
 *     and persist uploads (auto-OCR is disabled here to stay deterministic).
 *
 * Every account it creates is tagged with a per-run suffix and removed again,
 * so the existing database is never reset or reseeded.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';

// This suite checks upload/storage/auth behaviour, not OCR, so the automatic
// OCR pass (which needs the Python AI service) is switched off to stay
// deterministic. The real OCR + roll-number pipeline is covered in ai.test.js.
process.env.AI_AUTO_OCR = 'false';

const RUN = Date.now();
const TEACHER_EMAIL = `regtest-teacher-${RUN}@smarteval.test`;
const STUDENT_EMAIL = `regtest-student-${RUN}@smarteval.test`;
const PASSWORD = 'regtest1234';

let server;
let baseUrl;
let teacherToken;
let teacherId;
// Captured once from the student registration response: the register and login
// routes share a 5-requests/minute limiter, so we avoid extra login calls.
let studentToken;

async function request(method, path, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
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

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  // Collect stored file paths before deleting the jobs (cascade removes rows).
  const files = await query(
    `SELECT j.stored_path FROM bulk_jobs j
     JOIN users u ON u.id = j.teacher_id
     WHERE u.email IN ($1, $2)`,
    [TEACHER_EMAIL, STUDENT_EMAIL]
  );
  for (const f of files.rows) {
    try { fs.unlinkSync(f.stored_path); } catch { /* file already gone */ }
  }
  await query('DELETE FROM users WHERE email IN ($1, $2)', [TEACHER_EMAIL, STUDENT_EMAIL]);

  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

/* ------------------------------------------------------------------ */
/* PART 1 — registration role handling                                 */
/* ------------------------------------------------------------------ */

test('registering with role=teacher persists a TEACHER (the reported bug)', async () => {
  const r = await request('POST', '/api/auth/register', {
    body: { name: 'Regression Teacher', email: TEACHER_EMAIL, password: PASSWORD, role: 'teacher' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.user.role, 'teacher', 'the returned user must be a teacher');
  assert.ok(r.body.data.token, 'registration must return a token');
  teacherToken = r.body.data.token;
  teacherId = r.body.data.user.id;

  // The database row — not just the response — must say teacher.
  const row = await one('SELECT role FROM users WHERE id = $1', [teacherId]);
  assert.equal(row.role, 'teacher');
});

test('the freshly registered teacher restores a teacher session via GET /api/auth/me', async () => {
  const r = await request('GET', '/api/auth/me', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.role, 'teacher');
});

test('registering with role=admin is rejected (400) and no account is created', async () => {
  const adminEmail = `regtest-admin-${RUN}@smarteval.test`;
  const r = await request('POST', '/api/auth/register', {
    body: { name: 'Escalation Attempt', email: adminEmail, password: PASSWORD, role: 'admin' },
  });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.code, 'VALIDATION_ERROR');

  const created = await one('SELECT id FROM users WHERE email = $1', [adminEmail]);
  assert.equal(created, null, 'no admin account may be created');
});

test('registering as a student still creates a student profile (regression guard)', async () => {
  const r = await request('POST', '/api/auth/register', {
    body: {
      name: 'Regression Student',
      email: STUDENT_EMAIL,
      password: PASSWORD,
      role: 'student',
      program: 'B.E. Computer Engineering',
      division: 'TE-A',
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.user.role, 'student');
  assert.ok(r.body.data.user.rollNo, 'a student gets a roll number');
  studentToken = r.body.data.token;
});

test('logging in with a role that does not match the account is rejected (400)', async () => {
  const r = await request('POST', '/api/auth/login', {
    body: { email: STUDENT_EMAIL, password: PASSWORD, role: 'teacher' },
  });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.code, 'VALIDATION_ERROR');
});

/* ------------------------------------------------------------------ */
/* PART 9 — teacher analytics                                          */
/* ------------------------------------------------------------------ */

test('GET /api/analytics returns real teacher-scoped analytics (200)', async () => {
  const r = await request('GET', '/api/analytics', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const d = r.body.data;
  assert.ok(d.summary, 'summary is present');
  assert.equal(typeof d.summary.averageScore, 'number');
  assert.equal(typeof d.summary.agreementRate, 'number');
  assert.equal(typeof d.summary.averageAdjustment, 'number');
  assert.equal(typeof d.summary.completionRate, 'number');
  for (const key of ['averageScores', 'questionPerformance', 'statusDistribution', 'adjustments', 'completion', 'missingConcepts']) {
    assert.ok(Array.isArray(d[key]), `${key} must be an array`);
  }
  // A brand-new teacher has no data — every value must be zero/empty, never fabricated.
  assert.equal(d.summary.averageScore, 0);
  assert.equal(d.averageScores.length, 0);
});

test('a student cannot read teacher analytics (403)', async () => {
  const r = await request('GET', '/api/analytics', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

/* ------------------------------------------------------------------ */
/* PART 8 — bulk answer-sheet processing                               */
/* ------------------------------------------------------------------ */

test('GET /api/bulk-jobs returns an empty history for a new teacher (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
  assert.equal(r.body.data.length, 0);
});

test('GET /api/bulk-jobs/current returns 404 before any upload', async () => {
  const r = await request('GET', '/api/bulk-jobs/current', { token: teacherToken });
  assert.equal(r.status, 404, JSON.stringify(r.body));
  assert.equal(r.body.code, 'NOT_FOUND');
});

test('a student cannot access the bulk processing routes (403)', async () => {
  const r = await request('GET', '/api/bulk-jobs', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test('POST /api/bulk-jobs stores an uploaded PDF and opens a job (201)', async () => {
  const form = new FormData();
  const pdfBytes = Buffer.from('%PDF-1.4\n% regression test file\n%%EOF');
  form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'class-sheets.pdf');

  const res = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: form,
  });
  assert.equal(res.status, 201, await res.text());

  const current = await request('GET', '/api/bulk-jobs/current', { token: teacherToken });
  assert.equal(current.status, 200, JSON.stringify(current.body));
  assert.equal(current.body.data.fileName, 'class-sheets.pdf');
  // Auto-OCR is disabled in this suite, so the job honestly stays 'pending'.
  const jobRow = await one(
    'SELECT ocr_status, processed_pages FROM bulk_jobs WHERE teacher_id = $1',
    [teacherId]
  );
  assert.equal(jobRow.ocr_status, 'pending');
  assert.equal(Number(jobRow.processed_pages), 0);

  const history = await request('GET', '/api/bulk-jobs', { token: teacherToken });
  assert.equal(history.status, 200, JSON.stringify(history.body));
  assert.equal(history.body.data.length, 1);
});

test('POST /api/bulk-jobs rejects an unsupported file type (400)', async () => {
  const form = new FormData();
  form.append('file', new Blob([Buffer.from('not a sheet')], { type: 'text/plain' }), 'notes.txt');

  const res = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: form,
  });
  assert.equal(res.status, 400, await res.text());
});

test('GET /api/bulk-jobs/exceptions returns an (empty) manual-review queue (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs/exceptions', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
});
