/**
 * Non-teaching staff workflow test.
 *
 * Proves the offline examination front-office works end-to-end against the real
 * Express app and the real PostgreSQL database:
 *   - a staff account can register, sign in and restore its session,
 *   - staff can list examinations, the class roster and the bulk dashboard,
 *   - staff can upload a class answer-sheet file and open a processing job,
 *   - the upload is rejected for bad types and persisted (never lost),
 *   - staff are BLOCKED from teacher-only (analytics, roster, creation) and
 *     admin-only routes — marks approval/publishing are not reachable here.
 *
 * Auto-OCR is disabled so the suite stays deterministic; the real OCR +
 * roll-number pipeline is covered by ai.test.js.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';

process.env.AI_AUTO_OCR = 'false';

const RUN = Date.now();
const TEACHER_EMAIL = `stafftest-teacher-${RUN}@smarteval.test`;
const STAFF_EMAIL = `stafftest-staff-${RUN}@smarteval.test`;
const STUDENT_EMAIL = `stafftest-student-${RUN}@smarteval.test`;
const PASSWORD = 'stafftest1234';

let server;
let baseUrl;
let teacherToken;
let staffToken;
let staffId;
let studentToken;
let assessmentId;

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

  const teacher = await request('POST', '/api/auth/register', {
    body: { name: 'Staff Test Teacher', email: TEACHER_EMAIL, password: PASSWORD, role: 'teacher' },
  });
  const staff = await request('POST', '/api/auth/register', {
    body: { name: 'Staff Test Clerk', email: STAFF_EMAIL, password: PASSWORD, role: 'staff' },
  });
  const student = await request('POST', '/api/auth/register', {
    body: { name: 'Staff Test Student', email: STUDENT_EMAIL, password: PASSWORD, role: 'student' },
  });
  assert.equal(teacher.status, 201, JSON.stringify(teacher.body));
  assert.equal(staff.status, 201, JSON.stringify(staff.body));
  assert.equal(student.status, 201, JSON.stringify(student.body));
  teacherToken = teacher.body.data.token;
  staffToken = staff.body.data.token;
  staffId = staff.body.data.user.id;
  studentToken = student.body.data.token;

  // An offline, non-draft examination the sheets are uploaded against.
  const created = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `Staff Test Offline Exam ${RUN}`,
      subject: 'Operating Systems',
      durationMinutes: 30,
      totalMarks: 10,
      status: 'Active',
      mode: 'offline',
      questions: [
        { text: 'Explain process scheduling.', type: 'text', maxMarks: 10, modelAnswer: 'A scheduler picks the next process.' },
      ],
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assessmentId = created.body.data.id;
});

after(async () => {
  const files = await query(
    `SELECT j.stored_path FROM bulk_jobs j
     JOIN users u ON u.id = j.teacher_id
     WHERE u.email = $1`,
    [STAFF_EMAIL]
  );
  for (const f of files.rows) {
    try { fs.unlinkSync(f.stored_path); } catch { /* already gone */ }
  }
  if (assessmentId) await query('DELETE FROM assessments WHERE id = $1', [assessmentId]);
  await query('DELETE FROM users WHERE email IN ($1, $2, $3)', [TEACHER_EMAIL, STAFF_EMAIL, STUDENT_EMAIL]);

  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('a staff account registers with the staff role and restores its session', async () => {
  const me = await request('GET', '/api/auth/me', { token: staffToken });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(me.body.data.role, 'staff');
});

test('staff see the bulk-processing dashboard metrics (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs/overview', { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.data.metrics, 'metrics are present');
  for (const key of ['totalFiles', 'totalPages', 'studentsIdentified', 'groupedSheets', 'pending', 'failed', 'missingRolls', 'unidentified', 'manualCorrections']) {
    assert.equal(typeof r.body.data.metrics[key], 'number', `${key} must be a number`);
  }
  assert.ok(Array.isArray(r.body.data.jobs));
});

test('staff can list examinations to upload against (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs/assessments', { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
  assert.ok(r.body.data.some((a) => a.id === assessmentId), 'the active examination is listed');
});

test('staff can read the class roster (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs/students', { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
  if (r.body.data.length) {
    assert.ok(r.body.data[0].rollNo, 'roster rows carry a roll number');
    assert.ok(r.body.data[0].name, 'roster rows carry a name');
  }
});

test('staff upload a class answer-sheet PDF against an examination (201)', async () => {
  const form = new FormData();
  const pdfBytes = Buffer.from('%PDF-1.4\n% staff test sheet\n%%EOF');
  form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'class-sheets.pdf');
  form.append('assessmentId', assessmentId);

  const res = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${staffToken}` },
    body: form,
  });
  assert.equal(res.status, 201, await res.text());

  const job = await one(
    'SELECT id, assessment_id, teacher_id, stored_path FROM bulk_jobs WHERE teacher_id = $1',
    [staffId]
  );
  assert.ok(job, 'a job row is created for the staff uploader');
  assert.equal(job.assessment_id, assessmentId, 'the upload is linked to the chosen examination');
  assert.ok(fs.existsSync(job.stored_path), 'the original upload is kept on disk');
});

test('the staff upload appears in the upload history', async () => {
  const r = await request('GET', '/api/bulk-jobs', { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.length, 1);
  assert.equal(r.body.data[0].fileName, 'class-sheets.pdf');
});

test('staff can open the job detail with its files and pages', async () => {
  const job = await one('SELECT id FROM bulk_jobs WHERE teacher_id = $1', [staffId]);
  const r = await request('GET', `/api/bulk-jobs/${job.id}`, { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.assessmentId, assessmentId);
  assert.ok(Array.isArray(r.body.data.files));
  assert.ok(Array.isArray(r.body.data.pages));
  assert.equal(r.body.data.files.length, 1);
});

test('staff upload of an unsupported file type is rejected (400)', async () => {
  const form = new FormData();
  form.append('file', new Blob([Buffer.from('not a sheet')], { type: 'text/plain' }), 'notes.txt');
  const res = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${staffToken}` },
    body: form,
  });
  assert.equal(res.status, 400, await res.text());
});

test('staff can read the manual-exception queue (200)', async () => {
  const r = await request('GET', '/api/bulk-jobs/exceptions', { token: staffToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
});

test('staff are blocked from teacher-only routes (403)', async () => {
  const analytics = await request('GET', '/api/analytics', { token: staffToken });
  assert.equal(analytics.status, 403, JSON.stringify(analytics.body));
  const roster = await request('GET', '/api/students', { token: staffToken });
  assert.equal(roster.status, 403, JSON.stringify(roster.body));
  const create = await request('POST', '/api/assessments', {
    token: staffToken,
    body: { title: 'Staff Nope', subject: 'S', durationMinutes: 10, totalMarks: 1 },
  });
  assert.equal(create.status, 403, JSON.stringify(create.body));
});

test('staff are blocked from the admin routes (403)', async () => {
  const r = await request('GET', '/api/admin/overview', { token: staffToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test('a student cannot reach the bulk-processing module (403)', async () => {
  const r = await request('GET', '/api/bulk-jobs/overview', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

async function uploadBytes(token, name, bytes, assessment) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'application/pdf' }), name);
  if (assessment) form.append('assessmentId', assessment);
  const res = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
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

test('a corrupted PDF is rejected before it is queued (400)', async () => {
  const res = await uploadBytes(
    staffToken,
    'broken.pdf',
    Buffer.from('%PDF-1.4\n truncated, the file download was interrupted'),
    assessmentId
  );
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, 'PDF_CORRUPTED');
  const jobs = await query('SELECT COUNT(*)::int AS n FROM bulk_jobs WHERE teacher_id = $1', [staffId]);
  assert.equal(jobs.rows[0].n, 1, 'no new job is created for a rejected upload');
});

test('a password-protected PDF is rejected (400)', async () => {
  const bytes = Buffer.from('%PDF-1.6\n3 0 obj << >>\ntrailer << /Encrypt 3 0 R >>\n%%EOF', 'latin1');
  const res = await uploadBytes(staffToken, 'locked.pdf', bytes, assessmentId);
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, 'PDF_PASSWORD_PROTECTED');
});

test('a duplicate bulk upload of the same file is refused (409)', async () => {
  // Exactly the bytes used by the earlier successful upload.
  const res = await uploadBytes(
    staffToken,
    'class-sheets.pdf',
    Buffer.from('%PDF-1.4\n% staff test sheet\n%%EOF'),
    assessmentId
  );
  assert.equal(res.status, 409, JSON.stringify(res.body));
  assert.equal(res.body.code, 'DUPLICATE_UPLOAD');
  const jobs = await query('SELECT COUNT(*)::int AS n FROM bulk_jobs WHERE teacher_id = $1', [staffId]);
  assert.equal(jobs.rows[0].n, 1, 'the duplicate does not open a second job');
});
