/**
 * Full backend coverage — every route in the SmartEval API is exercised against
 * the real Express app and the real PostgreSQL database (no mocks, no stubs).
 *
 * Coverage map
 *   /api                           root
 *   /api/auth/*                    register, login, me, logout, forgot-password
 *   /api/health, /api/subjects     infra + filters
 *   /api/notifications/*           list, mark one read, mark all read
 *   /api/dashboard/teacher/*       stats, activity, activity-chart
 *   /api/search                    global search (teacher + student branches)
 *   /api/students (roster)         teacher roster + role guard
 *   /api/students/me/*             profile, password, assessments, dashboard, submissions
 *   /api/results*                  teacher list + student results (+ /api/student alias)
 *   /api/assessments*              CRUD, publish, archive, enrollments, questions
 *   /api/questions*                CRUD + ownership + rubric validation
 *   /api/submissions*              teacher explorer + student draft/submit/upload/status
 *   /api/evaluations*              queue, detail, approve, re-evaluate, list
 *
 * Everything created here is tagged with `TEST_TAG` and removed in `after`, so
 * the existing database is never reset or reseeded.
 *
 * Rate limits are real (strict 5/min, one shared limiter instance): this file
 * makes exactly 5 strict calls — the register + login fixtures in `before`,
 * a duplicate-email register, a wrong-password login and forgot-password — and
 * stays well under 60 medium / 300 loose calls. Register *body* validation is
 * covered by the pure-schema tests in unit.test.js rather than here so the
 * strict budget is not exceeded.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const stamp = Date.now();
const TEST_TAG = `ZZTEST-BE-${stamp}`;
// Rows created at/after this instant belong to this run and are cleaned up.
const runStart = new Date(Date.now() - 10_000);
const TEACHER_EMAIL = 'pppatil@sgmail.com';
const PASSWORD = 'demo1234';
const TEST_STUDENT_EMAIL = `zztest-be-${stamp}@smarteval.test`;

let server;
let baseUrl;

let teacherToken;
let teacherId;

let studentToken;      // freshly registered test student (fully isolated)
let studentUserId;
let studentRecordId;

let otherTeacherId;    // fixture teacher used for ownership checks
let otherTeacherToken;

const createdAssessmentIds = [];
const uploadedFilePaths = [];

let activeAssessmentId;   // Active + 1 question, student auto-assigned
let draftAssessmentId;    // Draft, student auto-assigned (unenrolled in the tests below)
let emptyAssessmentId;    // Active, no questions, student auto-assigned (unenrolled below)
let otherAssessmentId;    // owned by otherTeacher

let testQuestionId;
let testSubmissionId;
let testAnswerId;
let aiRan = false;        // true when the AI/ML service was reachable during the run
let aiSuggestedMarks;     // the real AI suggestion persisted for testAnswerId

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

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

async function uploadFile(token, { filename, type, content }) {
  const form = new FormData();
  if (filename) {
    form.append('file', new Blob([Buffer.from(content ?? 'file-bytes')], { type }), filename);
  }
  const res = await fetch(`${baseUrl}/api/submissions/upload`, {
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

const ok = (r, expected = 200) => assert.equal(r.status, expected, `${r.status} != ${expected}: ${JSON.stringify(r.body)}`);

/* ------------------------------------------------------------------ */
/* setup / teardown                                                    */
/* ------------------------------------------------------------------ */

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  // 1) login teacher (strict #1 after register below)
  const login = await request('POST', '/api/auth/login', { body: { email: TEACHER_EMAIL, password: PASSWORD } });
  ok(login);
  teacherToken = login.body.data.token;
  teacherId = login.body.data.user.id;

  // 2) register an isolated student (strict #2) — used for every student-side call
  const reg = await request('POST', '/api/auth/register', {
    body: {
      name: 'ZZ Test Student',
      email: TEST_STUDENT_EMAIL,
      password: PASSWORD,
      role: 'student',
      rollNo: `ZZTEST-ROLL-${stamp}`,
    },
  });
  ok(reg, 201);
  studentToken = reg.body.data.token;
  studentUserId = reg.body.data.user.id;

  const stu = await one('SELECT id FROM students WHERE user_id = $1', [studentUserId]);
  studentRecordId = stu.id;

  // 3) fixture: a second teacher for ownership checks (signed token, no login needed)
  const t2 = await query(
    `INSERT INTO users (name, email, password_hash, role, is_approved)
     VALUES ($1, $2, 'not-a-real-hash', 'teacher', TRUE) RETURNING id`,
    [`${TEST_TAG} Teacher B`, `${TEST_TAG}-teacher@smarteval.test`.toLowerCase()]
  );
  otherTeacherId = t2.rows[0].id;
  otherTeacherToken = jwt.sign({ sub: otherTeacherId }, env.JWT.secret, { expiresIn: '1h' });
});

after(async () => {
  for (const p of uploadedFilePaths) {
    try {
      fs.unlinkSync(p);
    } catch {
      /* ignore */
    }
  }
  for (const id of createdAssessmentIds) {
    await query('DELETE FROM assessments WHERE id = $1', [id]);
  }
  await query("DELETE FROM notifications WHERE description LIKE '%' || $1 || '%'", [TEST_TAG]);
  // Activity rows created by this teacher during the run (some, e.g. the archive
  // entry, carry no test tag in their detail).
  if (teacherId) {
    await query('DELETE FROM activity_log WHERE created_by = $1 AND created_at >= $2', [teacherId, runStart]);
  }
  await query("DELETE FROM activity_log WHERE detail LIKE '%' || $1 || '%'", [TEST_TAG]);
  if (otherTeacherId) await query('DELETE FROM users WHERE id = $1', [otherTeacherId]);
  await query('DELETE FROM users WHERE email = $1', [TEST_STUDENT_EMAIL]);

  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

/* ------------------------------------------------------------------ */
/* 1. root + health + subjects                                         */
/* ------------------------------------------------------------------ */

test('GET /api returns the API banner without auth', async () => {
  const r = await request('GET', '/api');
  ok(r);
  assert.equal(r.body.success, true);
  assert.ok(r.body.data.version);
});

test('GET /api/health requires auth and reports the database is reachable', async () => {
  ok(await request('GET', '/api/health'), 401);
  const r = await request('GET', '/api/health', { token: teacherToken });
  ok(r);
  assert.equal(r.body.data.status, 'ok');
  assert.equal(r.body.data.db, true);
});

test('GET /api/subjects and GET /api/assessments/subjects/list both work', async () => {
  const a = await request('GET', '/api/subjects', { token: teacherToken });
  ok(a);
  assert.ok(Array.isArray(a.body.data));
  const b = await request('GET', '/api/assessments/subjects/list', { token: teacherToken });
  ok(b);
  assert.ok(Array.isArray(b.body.data));
});

/* ------------------------------------------------------------------ */
/* 2. auth                                                             */
/* ------------------------------------------------------------------ */

test('POST /api/auth/register rejects a duplicate email (409)', async () => {
  const r = await request('POST', '/api/auth/register', {
    body: { name: 'Dup', email: TEST_STUDENT_EMAIL, password: PASSWORD, role: 'student' },
  });
  ok(r, 409);
  assert.equal(r.body.code, 'DUPLICATE');
});

test('POST /api/auth/login rejects a wrong password (400)', async () => {
  const r = await request('POST', '/api/auth/login', { body: { email: TEACHER_EMAIL, password: 'wrong-password' } });
  ok(r, 400);
  assert.equal(r.body.code, 'VALIDATION_ERROR');
});

test('GET /api/auth/me restores the teacher session', async () => {
  const r = await request('GET', '/api/auth/me', { token: teacherToken });
  ok(r);
  assert.equal(r.body.data.role, 'teacher');
  assert.equal(r.body.data.email, TEACHER_EMAIL);
  assert.ok(!('password_hash' in r.body.data), 'never leak the password hash');
});

test('GET /api/auth/me restores the student session with rollNo', async () => {
  const r = await request('GET', '/api/auth/me', { token: studentToken });
  ok(r);
  assert.equal(r.body.data.role, 'student');
  assert.equal(r.body.data.rollNo, `ZZTEST-ROLL-${stamp}`);
});

test('GET /api/auth/me rejects a garbage token (401)', async () => {
  const r = await request('GET', '/api/auth/me', { token: 'not.a.jwt' });
  ok(r, 401);
});

test('POST /api/auth/forgot-password returns a generic message', async () => {
  const r = await request('POST', '/api/auth/forgot-password', { body: { email: TEACHER_EMAIL } });
  ok(r);
  assert.match(r.body.message, /reset link/i);
});

test('POST /api/auth/logout succeeds', async () => {
  const r = await request('POST', '/api/auth/logout');
  ok(r);
});

/* ------------------------------------------------------------------ */
/* 3. notifications                                                    */
/* ------------------------------------------------------------------ */

test('notifications: list, mark one read, mark all read', async () => {
  const list = await request('GET', '/api/notifications', { token: studentToken });
  ok(list);
  assert.ok(Array.isArray(list.body.data));
  assert.ok(list.body.data.length >= 1, 'a fresh account has a welcome notification');

  const firstId = list.body.data[0].id;
  const mark = await request('PATCH', `/api/notifications/${firstId}/read`, { token: studentToken });
  ok(mark);
  assert.equal(mark.body.data.ok, true);

  const all = await request('POST', '/api/notifications/read-all', { token: studentToken });
  ok(all);
  assert.equal(all.body.data.ok, true);
});

test('marking an unknown notification read is 404', async () => {
  const r = await request('PATCH', `/api/notifications/${crypto.randomUUID()}/read`, { token: studentToken });
  ok(r, 404);
});

/* ------------------------------------------------------------------ */
/* 4. teacher dashboard                                                */
/* ------------------------------------------------------------------ */

test('teacher dashboard stats / activity / activity-chart load', async () => {
  const stats = await request('GET', '/api/dashboard/teacher/stats', { token: teacherToken });
  ok(stats);
  assert.equal(typeof stats.body.data.activeAssessments, 'number');

  const activity = await request('GET', '/api/dashboard/teacher/activity', { token: teacherToken });
  ok(activity);
  assert.ok(Array.isArray(activity.body.data));

  const chart = await request('GET', '/api/dashboard/teacher/activity-chart', { token: teacherToken });
  ok(chart);
  assert.equal(chart.body.data.length, 14);
});

test('a student cannot read the teacher dashboard (403)', async () => {
  ok(await request('GET', '/api/dashboard/teacher/stats', { token: studentToken }), 403);
});

/* ------------------------------------------------------------------ */
/* 5. search                                                           */
/* ------------------------------------------------------------------ */

test('global search works for teachers', async () => {
  const r = await request('GET', '/api/search?q=a', { token: teacherToken });
  ok(r);
  assert.ok(Array.isArray(r.body.data));
});

test('global search works for students and returns [] for an empty query', async () => {
  ok(await request('GET', '/api/search?q=a', { token: studentToken }));
  const empty = await request('GET', '/api/search', { token: studentToken });
  ok(empty);
  assert.deepEqual(empty.body.data, []);
});

/* ------------------------------------------------------------------ */
/* 6. teacher student roster                                           */
/* ------------------------------------------------------------------ */

test('GET /api/students returns the roster for a teacher and 403 for a student', async () => {
  const r = await request('GET', '/api/students', { token: teacherToken });
  ok(r);
  assert.ok(r.body.data.every((s) => 'rollNo' in s && 'averageScore' in s));
  ok(await request('GET', '/api/students', { token: studentToken }), 403);
});

/* ------------------------------------------------------------------ */
/* 7. student self-service                                             */
/* ------------------------------------------------------------------ */

test('GET /api/students/me returns the profile and 403 for a teacher', async () => {
  const r = await request('GET', '/api/students/me', { token: studentToken });
  ok(r);
  assert.equal(r.body.data.rollNo, `ZZTEST-ROLL-${stamp}`);
  ok(await request('GET', '/api/students/me', { token: teacherToken }), 403);
});

test('PATCH /api/students/me with an empty body is a safe no-op', async () => {
  const r = await request('PATCH', '/api/students/me', { token: studentToken, body: {} });
  ok(r);
  assert.equal(r.body.data.email, TEST_STUDENT_EMAIL);
});

test('PATCH /api/students/me/password rejects a wrong current password (400)', async () => {
  const r = await request('PATCH', '/api/students/me/password', {
    token: studentToken,
    body: { currentPassword: 'definitely-wrong', newPassword: 'newpassword123' },
  });
  ok(r, 400);
  assert.equal(r.body.code, 'VALIDATION_ERROR');
});

test('GET /api/students/me/assessments + dashboard work; unknown assessment is 404', async () => {
  const list = await request('GET', '/api/students/me/assessments', { token: studentToken });
  ok(list);
  assert.ok(Array.isArray(list.body.data));

  const dash = await request('GET', '/api/students/me/dashboard', { token: studentToken });
  ok(dash);
  assert.ok(dash.body.data.counts);

  ok(await request('GET', `/api/students/me/assessments/${crypto.randomUUID()}`, { token: studentToken }), 404);
});

/* ------------------------------------------------------------------ */
/* 8. assessment CRUD + ownership                                      */
/* ------------------------------------------------------------------ */

test('teacher creates the Active/1-question fixture assessment (201)', async () => {
  const r = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Active Assessment`,
      subject: `${TEST_TAG} Subject`,
      description: 'backend coverage fixture',
      durationMinutes: 45,
      totalMarks: 10,
      status: 'Active',
      questions: [
        {
          text: `${TEST_TAG} Explain normalization with examples.`,
          type: 'text',
          maxMarks: 10,
          modelAnswer: 'SECRET MODEL ANSWER',
          expectedConcepts: ['1NF', '2NF', '3NF'],
          keywords: ['normal form', 'redundancy'],
          rubric: [{ criteria: 'Correctness', marks: 6 }, { criteria: 'Clarity', marks: 4 }],
        },
      ],
    },
  });
  ok(r, 201);
  assert.equal(r.body.data.questionCount, 1);
  assert.equal(r.body.data.totalMarks, 10);
  activeAssessmentId = r.body.data.id;
  createdAssessmentIds.push(activeAssessmentId);
  testQuestionId = (await one('SELECT id FROM questions WHERE assessment_id = $1 ORDER BY number LIMIT 1', [activeAssessmentId])).id;
});

test('teacher creates Draft and empty Active fixtures (201)', async () => {
  const draft = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Draft Assessment`, subject: `${TEST_TAG} Subject`,
      durationMinutes: 20, totalMarks: 5, status: 'Draft',
      questions: [{ text: `${TEST_TAG} Describe a foreign key.`, type: 'text', maxMarks: 5 }],
    },
  });
  ok(draft, 201);
  draftAssessmentId = draft.body.data.id;
  createdAssessmentIds.push(draftAssessmentId);

  const empty = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Empty Assessment`, subject: `${TEST_TAG} Subject`,
      durationMinutes: 15, totalMarks: 1, status: 'Active', questions: [],
    },
  });
  ok(empty, 201);
  emptyAssessmentId = empty.body.data.id;
  createdAssessmentIds.push(emptyAssessmentId);
});

test('POST /api/assessments rejects inconsistent marks (400) and a student (403)', async () => {
  const bad = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Bad`, subject: 'S', durationMinutes: 10, totalMarks: 10,
      questions: [{ text: `${TEST_TAG} short question text`, type: 'text', maxMarks: 3 }],
    },
  });
  ok(bad, 400);
  assert.equal(bad.body.code, 'VALIDATION_ERROR');

  const forbidden = await request('POST', '/api/assessments', {
    token: studentToken,
    body: { title: `${TEST_TAG} Nope`, subject: 'S', durationMinutes: 10, totalMarks: 1 },
  });
  ok(forbidden, 403);
});

test('GET /api/assessments filters and lists only the teacher own assessments', async () => {
  ok(await request('GET', '/api/assessments?status=All', { token: teacherToken }));
  ok(await request('GET', '/api/assessments?status=Draft', { token: teacherToken }));
  ok(await request('GET', '/api/assessments?sort=name', { token: teacherToken }));
  const search = await request('GET', `/api/assessments?search=${encodeURIComponent(TEST_TAG)}`, { token: teacherToken });
  ok(search);
  assert.ok(search.body.data.every((a) => a.title.includes(TEST_TAG)));
  ok(await request('GET', '/api/assessments', { token: studentToken }), 403);
});

test('GET /api/assessments/:id enforces ownership and 404s unknown ids', async () => {
  ok(await request('GET', `/api/assessments/${activeAssessmentId}`, { token: teacherToken }));
  // Creating an assessment auto-assigns every student, so the student can read it.
  ok(await request('GET', `/api/assessments/${activeAssessmentId}`, { token: studentToken }), 200, 'auto-assigned student');
  ok(await request('GET', `/api/assessments/${crypto.randomUUID()}`, { token: teacherToken }), 404);
});

test('PUT /api/assessments/:id updates metadata and rejects non-owners (404)', async () => {
  const r = await request('PUT', `/api/assessments/${activeAssessmentId}`, {
    token: teacherToken, body: { description: 'updated description' },
  });
  ok(r);
  assert.equal(r.body.data.description, 'updated description');

  ok(await request('PUT', `/api/assessments/${activeAssessmentId}`, { token: studentToken, body: { description: 'x' } }), 403);

  const created = await request('POST', '/api/assessments', {
    token: otherTeacherToken,
    body: { title: `${TEST_TAG} Other Teacher`, subject: 'S', durationMinutes: 10, totalMarks: 1, status: 'Active' },
  });
  ok(created, 201);
  otherAssessmentId = created.body.data.id;
  createdAssessmentIds.push(otherAssessmentId);
  ok(await request('PUT', `/api/assessments/${otherAssessmentId}`, { token: teacherToken, body: { description: 'hijack' } }), 404);
});

/* ------------------------------------------------------------------ */
/* 9. enrollment                                                       */
/* ------------------------------------------------------------------ */

test('enrollment: enroll, list, and remove a student', async () => {
  // Assessments auto-assign every student at creation, so clear the student
  // first to exercise the explicit enroll endpoint returning a real count.
  await request('DELETE', `/api/assessments/${activeAssessmentId}/enroll/${studentRecordId}`, { token: teacherToken });

  const enr = await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, {
    token: teacherToken, body: { studentIds: [studentRecordId] },
  });
  ok(enr, 201);
  assert.equal(enr.body.data.enrolled, 1);

  const roster = await request('GET', `/api/assessments/${activeAssessmentId}/enrollments`, { token: teacherToken });
  ok(roster);
  assert.ok(roster.body.data.some((s) => s.id === studentRecordId));

  // idempotent re-enroll
  const again = await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, {
    token: teacherToken, body: { studentIds: [studentRecordId] },
  });
  ok(again, 201);
  assert.equal(again.body.data.enrolled, 0);

  ok(await request('DELETE', `/api/assessments/${activeAssessmentId}/enroll/${studentRecordId}`, { token: teacherToken }));
  const after = await request('GET', `/api/assessments/${activeAssessmentId}/enrollments`, { token: teacherToken });
  ok(after);
  assert.ok(!after.body.data.some((s) => s.id === studentRecordId));

  // put the enrollment back for the submission flow
  ok(await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, {
    token: teacherToken, body: { studentIds: [studentRecordId] },
  }), 201);
});

test('enrollment validates input and ownership', async () => {
  ok(await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, { token: teacherToken, body: { studentIds: [] } }), 400);
  ok(await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, { token: teacherToken, body: { studentIds: ['not-a-uuid'] } }), 400);
  ok(await request('POST', `/api/assessments/${activeAssessmentId}/enroll`, { token: teacherToken, body: { studentIds: [crypto.randomUUID()] } }), 400);
  ok(await request('POST', `/api/assessments/${otherAssessmentId}/enroll`, { token: teacherToken, body: { studentIds: [studentRecordId] } }), 404);
  ok(await request('GET', `/api/assessments/${otherAssessmentId}/enrollments`, { token: teacherToken }), 404);
});

/* ------------------------------------------------------------------ */
/* 10. questions                                                       */
/* ------------------------------------------------------------------ */

test('teacher question bank lists, reads, creates, edits and deletes', async () => {
  const list = await request('GET', '/api/questions?type=All', { token: teacherToken });
  ok(list);
  assert.ok(Array.isArray(list.body.data));

  const filtered = await request('GET', `/api/questions?search=${encodeURIComponent(TEST_TAG)}`, { token: teacherToken });
  ok(filtered);
  assert.ok(filtered.body.data.length >= 1);

  const detail = await request('GET', `/api/questions/${testQuestionId}`, { token: teacherToken });
  ok(detail);
  assert.equal(detail.body.data.modelAnswer, 'SECRET MODEL ANSWER');
  assert.ok(Array.isArray(detail.body.data.rubric));

  const created = await request('POST', '/api/questions', {
    token: teacherToken,
    body: { assessmentId: emptyAssessmentId, text: `${TEST_TAG} Temporary question?`, type: 'text', maxMarks: 4 },
  });
  ok(created, 201);
  const tempId = created.body.data.id;

  const updated = await request('PUT', `/api/questions/${tempId}`, { token: teacherToken, body: { maxMarks: 6 } });
  ok(updated);
  assert.equal(updated.body.data.maxMarks, 6);

  ok(await request('DELETE', `/api/questions/${tempId}`, { token: teacherToken }));
  ok(await request('GET', `/api/questions/${tempId}`, { token: teacherToken }), 404);
});

test('questions: student forbidden, unknown 404, ownership enforced, rubric validated', async () => {
  ok(await request('GET', '/api/questions', { token: studentToken }), 403);
  ok(await request('GET', `/api/questions/${crypto.randomUUID()}`, { token: teacherToken }), 404);

  // question belonging to the other teacher
  const otherQ = await request('POST', '/api/questions', {
    token: otherTeacherToken,
    body: { assessmentId: otherAssessmentId, text: `${TEST_TAG} Other teacher question`, type: 'text', maxMarks: 5 },
  });
  ok(otherQ, 201);
  ok(await request('GET', `/api/questions/${otherQ.body.data.id}`, { token: teacherToken }), 404);
  ok(await request('PUT', `/api/questions/${otherQ.body.data.id}`, { token: teacherToken, body: { maxMarks: 1 } }), 404);
  ok(await request('DELETE', `/api/questions/${otherQ.body.data.id}`, { token: teacherToken }), 404);

  // rubric that does not add up to maxMarks
  const badRubric = await request('POST', '/api/questions', {
    token: teacherToken,
    body: {
      assessmentId: emptyAssessmentId, text: `${TEST_TAG} Rubric mismatch question`, type: 'text', maxMarks: 10,
      rubric: [{ criteria: 'Half', marks: 5 }],
    },
  });
  ok(badRubric, 400);
  assert.equal(badRubric.body.code, 'VALIDATION_ERROR');
});

/* ------------------------------------------------------------------ */
/* 11. student draft / submit / upload / status                        */
/* ------------------------------------------------------------------ */

test('a student cannot use the teacher submission explorer (403)', async () => {
  ok(await request('GET', '/api/submissions', { token: studentToken }), 403);
  ok(await request('GET', `/api/submissions/${crypto.randomUUID()}`, { token: studentToken }), 403);
});

test('draft: saving requires enrollment (403) then works for an enrolled student', async () => {
  // The Draft fixture is auto-assigned too; remove the student to prove the
  // enrollment gate before checking the enrolled path on the Active assessment.
  await request('DELETE', `/api/assessments/${draftAssessmentId}/enroll/${studentRecordId}`, { token: teacherToken });

  ok(await request('PUT', `/api/assessments/${draftAssessmentId}/draft`, {
    token: studentToken, body: { answers: { [testQuestionId]: { text: 'nope' } } },
  }), 403);

  const save = await request('PUT', `/api/assessments/${activeAssessmentId}/draft`, {
    token: studentToken,
    body: { answers: { [testQuestionId]: { text: 'draft answer', fileName: 'scan.pdf' } } },
  });
  ok(save);
  assert.ok(save.body.data.savedAt);
});

test('GET draft returns the saved answer for the student', async () => {
  const r = await request('GET', `/api/assessments/${activeAssessmentId}/draft`, { token: studentToken });
  ok(r);
  assert.equal(r.body.data[testQuestionId].text, 'draft answer');
  assert.equal(r.body.data[testQuestionId].fileName, 'scan.pdf');
});

test('submitting a Draft assessment is rejected (409)', async () => {
  const r = await request('POST', `/api/assessments/${draftAssessmentId}/submit`, {
    token: studentToken, body: { answers: { [testQuestionId]: { text: 'x' } } },
  });
  ok(r, 409);
});

test('submitting to an assessment you are not enrolled in is rejected (403)', async () => {
  // Remove the auto-assignment so the enrollment check (not the empty-answers
  // check) is what rejects the submission.
  await request('DELETE', `/api/assessments/${emptyAssessmentId}/enroll/${studentRecordId}`, { token: teacherToken });

  const r = await request('POST', `/api/assessments/${emptyAssessmentId}/submit`, {
    token: studentToken, body: { answers: {} },
  });
  ok(r, 403);
});

test('file upload: rejects bad types / missing files and stages a PDF', async () => {
  const badType = await uploadFile(studentToken, { filename: 'evil.exe', type: 'application/x-msdownload', content: 'MZ' });
  ok(badType, 400);
  assert.equal(badType.body.code, 'VALIDATION_ERROR');

  const none = await uploadFile(studentToken, {});
  ok(none, 400);

  ok(await request('POST', '/api/submissions/upload', { token: teacherToken }), 403);

  // Uploaded before submitting (the real student flow): the answer does not
  // exist yet, so the file is staged on disk without a 500.
  const pdf = await uploadFile(studentToken, { filename: 'scan.pdf', type: 'application/pdf', content: '%PDF-1.4 test' });
  ok(pdf);
  assert.equal(pdf.body.data.fileName, 'scan.pdf');
  assert.equal(pdf.body.data.mimeType, 'application/pdf');
  if (typeof pdf.body.data.url === 'string') uploadedFilePaths.push(pdf.body.data.url);
});

test('student submits the Active assessment (201) and a second attempt is 409', async () => {
  const r = await request('POST', `/api/assessments/${activeAssessmentId}/submit`, {
    token: studentToken,
    body: { answers: { [testQuestionId]: { text: 'My final answer about normalization.', fileName: 'scan.pdf' } } },
  });
  ok(r, 201);
  assert.ok(r.body.data.submittedAt);

  const sub = await one(
    'SELECT id FROM submissions WHERE assessment_id = $1 AND student_id = $2 ORDER BY attempt_number DESC LIMIT 1',
    [activeAssessmentId, studentRecordId]
  );
  testSubmissionId = sub.id;
  const ans = await one('SELECT id FROM answers WHERE submission_id = $1 LIMIT 1', [testSubmissionId]);
  testAnswerId = ans.id;

  // The staged scan is attached to the newly created answer (answer_id is NOT NULL).
  const file = await one('SELECT original_name, size_bytes FROM uploaded_files WHERE answer_id = $1', [testAnswerId]);
  assert.ok(file, 'the uploaded scan should be linked to the answer');
  assert.equal(file.original_name, 'scan.pdf');
  assert.ok(Number(file.size_bytes) > 0);

  const second = await request('POST', `/api/assessments/${activeAssessmentId}/submit`, {
    token: studentToken, body: { answers: { [testQuestionId]: { text: 'again' } } },
  });
  ok(second, 409);
});

test('GET /api/submissions/:id/status returns the submission timeline', async () => {
  const r = await request('GET', `/api/submissions/${testSubmissionId}/status`, { token: studentToken });
  ok(r);
  assert.equal(r.body.data.status, 'Submitted');
  assert.ok(Array.isArray(r.body.data.history));
  ok(await request('GET', `/api/submissions/${crypto.randomUUID()}/status`, { token: studentToken }), 404);
});

/* ------------------------------------------------------------------ */
/* 12. teacher submission explorer                                     */
/* ------------------------------------------------------------------ */

test('teacher submission explorer lists answers and returns one detail', async () => {
  const list = await request('GET', '/api/submissions?assessmentId=All&status=All', { token: teacherToken });
  ok(list);
  assert.ok(Array.isArray(list.body.data));

  const detail = await request('GET', `/api/submissions/${testAnswerId}`, { token: teacherToken });
  ok(detail);
  assert.ok(detail.body.data.submission);
  assert.ok(detail.body.data.question);
  ok(await request('GET', `/api/submissions/${crypto.randomUUID()}`, { token: teacherToken }), 404);
});

/* ------------------------------------------------------------------ */
/* 13. evaluations                                                     */
/* ------------------------------------------------------------------ */

test('evaluation queue, detail, list and role guard', async () => {
  const queue = await request('GET', '/api/evaluations/queue', { token: teacherToken });
  ok(queue);
  assert.ok(Array.isArray(queue.body.data));

  const all = await request('GET', '/api/evaluations', { token: teacherToken });
  ok(all);
  assert.ok(Array.isArray(all.body.data));

  const detail = await request('GET', `/api/evaluations/${testAnswerId}`, { token: teacherToken });
  ok(detail);
  assert.equal(detail.body.data.evaluation, null, 'AI is not implemented');
  assert.equal(detail.body.data.review, null, 'not reviewed yet');

  ok(await request('GET', `/api/evaluations/${crypto.randomUUID()}`, { token: teacherToken }), 404);
  ok(await request('GET', '/api/evaluations/queue', { token: studentToken }), 403);

  // An answer the teacher has not reviewed yet is not visible to the student.
  ok(await request('GET', `/api/students/me/results/${activeAssessmentId}`, { token: studentToken }), 404);
});

test('re-evaluate stores a real AI suggestion (or reports AI_UNAVAILABLE) and 404s unknown answers', async () => {
  const r = await request('POST', `/api/evaluations/${testAnswerId}/re-evaluate`, { token: teacherToken });
  if (r.status === 503) {
    // The AI/ML service is intentionally offline in this environment.
    assert.equal(r.body.code, 'AI_UNAVAILABLE');
  } else {
    // The AI/ML service is running: a genuine suggestion must be persisted.
    ok(r);
    assert.ok(r.body.data.aiEvaluationId, 'a real ai_evaluations row id is returned');
    assert.equal(typeof r.body.data.suggestedMarks, 'number');
    aiRan = true;
    aiSuggestedMarks = r.body.data.suggestedMarks;
  }
  ok(await request('POST', `/api/evaluations/${crypto.randomUUID()}/re-evaluate`, { token: teacherToken }), 404);
});

test('approve: validation (400), student forbidden (403), unknown 404', async () => {
  ok(await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken, body: { finalMarks: 999, feedback: 'too high' },
  }), 400);
  ok(await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken, body: { finalMarks: 5, feedback: '' },
  }), 400);
  ok(await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: studentToken, body: { finalMarks: 10, feedback: 'self approve' },
  }), 403);
  ok(await request('POST', `/api/evaluations/${crypto.randomUUID()}/approve`, {
    token: teacherToken, body: { finalMarks: 1, feedback: 'ghost' },
  }), 404);
});

test('teacher approves the answer; submission becomes Approved with a real review', async () => {
  const r = await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken,
    body: { finalMarks: 8, feedback: 'Good structure; expand on 3NF.', comments: 'internal note' },
  });
  ok(r);
  assert.equal(r.body.data.finalMarks, 8);
  assert.equal(r.body.data.acceptedAI, false);

  const sub = await one('SELECT status FROM submissions WHERE id = $1', [testSubmissionId]);
  assert.equal(sub.status, 'Approved');

  const detail = await request('GET', `/api/evaluations/${testAnswerId}`, { token: teacherToken });
  ok(detail);
  assert.equal(detail.body.data.review.finalMarks, 8);
  // The teacher's mark is authoritative. An AI score is only ever present when
  // the AI/ML service really ran — never fabricated alongside a review.
  if (aiRan) {
    assert.equal(detail.body.data.submission.aiScore, aiSuggestedMarks, 'the stored AI score is the real suggestion');
  } else {
    assert.equal(detail.body.data.submission.aiScore, undefined, 'AI score is never invented');
  }
});

/* ------------------------------------------------------------------ */
/* 14. results + publication                                           */
/* ------------------------------------------------------------------ */

test('teacher results: list, filter by assessment, and 403 for students', async () => {
  ok(await request('GET', '/api/results?assessmentId=All', { token: teacherToken }));
  const filtered = await request('GET', `/api/results?assessmentId=${activeAssessmentId}`, { token: teacherToken });
  ok(filtered);
  assert.ok(filtered.body.data.every((r) => r.assessmentId === activeAssessmentId));
  ok(await request('GET', '/api/results', { token: studentToken }), 403);
});

test('once the teacher has approved it, the student sees the mark (status Approved)', async () => {
  // Teacher approval — not publication — is the gate that reveals a result.
  const r = await request('GET', `/api/students/me/results/${activeAssessmentId}`, { token: studentToken });
  ok(r);
  assert.equal(r.body.data.score, 8);
  assert.equal(r.body.data.status, 'Approved');
  assert.equal(r.body.data.questions[0].teacherFinal, 8);
});

test('publishing releases the approved submission and is idempotent-safe', async () => {
  const r = await request('POST', `/api/assessments/${activeAssessmentId}/publish`, { token: teacherToken });
  ok(r);
  assert.match(r.body.message, /1 result/);
  const sub = await one('SELECT status FROM submissions WHERE id = $1', [testSubmissionId]);
  assert.equal(sub.status, 'Published');
});

test('after publication the student sees the result with the teacher mark', async () => {
  const list = await request('GET', '/api/students/me/results', { token: studentToken });
  ok(list);
  const mine = list.body.data.find((x) => x.assessmentId === activeAssessmentId);
  assert.ok(mine, 'the published result must appear');
  assert.equal(mine.score, 8);
  assert.equal(mine.status, 'Published');

  const detail = await request('GET', `/api/students/me/results/${activeAssessmentId}`, { token: studentToken });
  ok(detail);
  assert.equal(detail.body.data.score, 8);
  assert.equal(detail.body.data.questions[0].teacherFinal, 8);
  if (aiRan) {
    assert.equal(detail.body.data.questions[0].aiSuggested, aiSuggestedMarks, 'the published AI suggestion is the real one');
  } else {
    assert.equal(detail.body.data.questions[0].aiSuggested, 0, 'no fabricated AI score');
  }

  // the /api/student alias is mounted too
  ok(await request('GET', '/api/student/me/results', { token: studentToken }));
});

test('publication rules: draft cannot publish (409), published cannot archive (409)', async () => {
  ok(await request('POST', `/api/assessments/${draftAssessmentId}/publish`, { token: teacherToken }), 409);
  ok(await request('POST', `/api/assessments/${activeAssessmentId}/archive`, { token: teacherToken }), 409);

  // an unpublished assessment can be archived
  const archived = await request('POST', `/api/assessments/${draftAssessmentId}/archive`, { token: teacherToken });
  ok(archived);
  assert.equal(archived.body.data.status, 'Completed');
});

test('publish / archive reject non-owners (404)', async () => {
  ok(await request('POST', `/api/assessments/${otherAssessmentId}/publish`, { token: teacherToken }), 404);
  ok(await request('POST', `/api/assessments/${otherAssessmentId}/archive`, { token: teacherToken }), 404);
});

test('a question that already has student answers cannot be deleted (409)', async () => {
  const r = await request('DELETE', `/api/questions/${testQuestionId}`, { token: teacherToken });
  ok(r, 409);
  assert.equal(r.body.code, 'CONFLICT');
});
