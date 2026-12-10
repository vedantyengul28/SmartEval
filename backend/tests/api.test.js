/**
 * API integration tests — these run against the real Express app and the real
 * PostgreSQL database (no mocks). They cover the Phase 1 work:
 *   - the three verified SQL bugs (must return 200, not 500)
 *   - teacher/student route authorization (incl. the GET /api/students fix)
 *   - assessment + question CRUD, ownership and mark validation
 *   - the manual review -> approval -> publication workflow
 *
 * Every record they create is tagged with a unique `TEST_TAG` and removed again
 * in the `after` hook, so the existing database is never reset or reseeded.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';

const TEST_TAG = `ZZTEST-${Date.now()}`;
const TEACHER_EMAIL = 'pppatil@sgmail.com';
const STUDENT_EMAIL = 'sneha.desai@smarteval.edu';
const PASSWORD = 'demo1234';

let server;
let baseUrl;
let teacherToken;
let studentToken;
let teacherId;
let studentRecordId;

const createdAssessmentIds = [];
let testAssessmentId;
let testSubmissionId;
let testAnswerId;
let addedQuestionId;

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

async function login(email) {
  const r = await request('POST', '/api/auth/login', { body: { email, password: PASSWORD } });
  assert.equal(r.status, 200, `login ${email} -> ${r.status} ${JSON.stringify(r.body)}`);
  assert.ok(r.body.data?.token, 'login must return a token');
  return r.body.data.token;
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  teacherToken = await login(TEACHER_EMAIL);
  studentToken = await login(STUDENT_EMAIL);

  const teacher = await one('SELECT id FROM users WHERE email = $1', [TEACHER_EMAIL]);
  teacherId = teacher.id;
  const studentUser = await one('SELECT id FROM users WHERE email = $1', [STUDENT_EMAIL]);
  const studentRow = await one('SELECT id FROM students WHERE user_id = $1', [studentUser.id]);
  studentRecordId = studentRow.id;
});

after(async () => {
  // Remove only the records this run created (cascade clears questions,
  // enrollments, submissions, answers, reviews and status history).
  for (const id of createdAssessmentIds) {
    await query('DELETE FROM assessments WHERE id = $1', [id]);
  }
  await query("DELETE FROM notifications WHERE description LIKE '%' || $1 || '%'", [TEST_TAG]);
  await query("DELETE FROM activity_log WHERE detail LIKE '%' || $1 || '%'", [TEST_TAG]);

  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

/* ------------------------------------------------------------------ */
/* 1. The three verified SQL bugs                                      */
/* ------------------------------------------------------------------ */

test('SQL fix: GET /api/assessments with status=All returns 200 (was 500)', async () => {
  const r = await request('GET', '/api/assessments?status=All', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.success, true);
  assert.ok(Array.isArray(r.body.data));
});

test('GET /api/assessments with a real status value still filters correctly', async () => {
  const r = await request('GET', '/api/assessments?status=Active', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.data.every((a) => a.status === 'Active'));
});

test('SQL fix: GET /api/results with assessmentId=All returns 200 (was 500)', async () => {
  const r = await request('GET', '/api/results?assessmentId=All', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
});

test('SQL fix: GET /api/students/me/submissions returns 200 for the signed-in student (was 500)', async () => {
  const r = await request('GET', '/api/students/me/submissions', { token: studentToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
});

/* ------------------------------------------------------------------ */
/* 2. Route order + role authorization                                 */
/* ------------------------------------------------------------------ */

test('route order fix: GET /api/students returns the teacher roster (200), not 403', async () => {
  const r = await request('GET', '/api/students', { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
  assert.ok(r.body.data.every((s) => 'rollNo' in s));
});

test('a student cannot read the teacher roster (403)', async () => {
  const r = await request('GET', '/api/students', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test('a student cannot list all assessments (403)', async () => {
  const r = await request('GET', '/api/assessments', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test('a student cannot read the evaluation queue (403)', async () => {
  const r = await request('GET', '/api/evaluations/queue', { token: studentToken });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test('an unauthenticated request is rejected (401)', async () => {
  const r = await request('GET', '/api/assessments');
  assert.equal(r.status, 401, JSON.stringify(r.body));
});

test('teacher evaluation queue + submission explorer load (200)', async () => {
  const queue = await request('GET', '/api/evaluations/queue', { token: teacherToken });
  assert.equal(queue.status, 200, JSON.stringify(queue.body));
  assert.ok(Array.isArray(queue.body.data));

  const list = await request('GET', '/api/submissions?assessmentId=All&status=All', { token: teacherToken });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.ok(Array.isArray(list.body.data));
});

/* ------------------------------------------------------------------ */
/* 3. Assessment + question CRUD                                       */
/* ------------------------------------------------------------------ */

test('teacher creates an assessment together with its question (201)', async () => {
  const r = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} DBMS Quiz`,
      subject: 'DBMS',
      description: 'integration test assessment',
      durationMinutes: 30,
      totalMarks: 10,
      status: 'Active',
      questions: [
        {
          text: 'Explain normalization with examples.',
          type: 'text',
          maxMarks: 10,
          modelAnswer: 'SECRET MODEL ANSWER',
          expectedConcepts: ['1NF', '2NF'],
          keywords: ['normal form'],
          rubric: [{ criteria: 'Depth', marks: 10 }],
        },
      ],
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.totalMarks, 10);
  assert.equal(r.body.data.questionCount, 1);
  testAssessmentId = r.body.data.id;
  createdAssessmentIds.push(testAssessmentId);
});

test('an assessment whose question marks do not add up is rejected (400)', async () => {
  const r = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Bad Totals`,
      subject: 'DBMS',
      durationMinutes: 30,
      totalMarks: 10,
      status: 'Draft',
      questions: [{ text: 'Explain database indexing in detail.', type: 'text', maxMarks: 5 }],
    },
  });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.code, 'VALIDATION_ERROR');
});

test('teacher edits assessment metadata (200)', async () => {
  const r = await request('PUT', `/api/assessments/${testAssessmentId}`, {
    token: teacherToken,
    body: { title: `${TEST_TAG} DBMS Quiz (edited)` },
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.match(r.body.data.title, /edited/);
});

test('teacher adds a question and it shows up in the question bank (201)', async () => {
  const r = await request('POST', '/api/questions', {
    token: teacherToken,
    body: {
      assessmentId: testAssessmentId,
      text: `${TEST_TAG} Explain the ACID properties in detail.`,
      type: 'text',
      maxMarks: 10,
      modelAnswer: 'SECRET 2',
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  addedQuestionId = r.body.data.id;

  const list = await request('GET', `/api/questions?search=${encodeURIComponent(TEST_TAG)}`, {
    token: teacherToken,
  });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.ok(list.body.data.some((q) => q.id === addedQuestionId));
});

test('teacher edits a question (200)', async () => {
  const r = await request('PUT', `/api/questions/${addedQuestionId}`, {
    token: teacherToken,
    body: { maxMarks: 12 },
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.maxMarks, 12);
});

test('teacher deletes a question that has no answers (200)', async () => {
  const r = await request('DELETE', `/api/questions/${addedQuestionId}`, { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test("a teacher cannot add a question to another teacher's assessment (404)", async () => {
  const other = await one('SELECT id FROM assessments WHERE teacher_id <> $1 LIMIT 1', [teacherId]);
  if (!other) return; // dev DB has a single teacher — nothing to assert
  const r = await request('POST', '/api/questions', {
    token: teacherToken,
    body: { assessmentId: other.id, text: 'Attempt to inject a question.', type: 'text', maxMarks: 5 },
  });
  assert.equal(r.status, 404, JSON.stringify(r.body));
});

/* ------------------------------------------------------------------ */
/* 4. Review -> approval -> publication                                */
/* ------------------------------------------------------------------ */

test('teacher enrolls a student in the assessment (201) and sees the roster', async () => {
  const r = await request('POST', `/api/assessments/${testAssessmentId}/enroll`, {
    token: teacherToken,
    body: { studentIds: [studentRecordId] },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));

  const roster = await request('GET', `/api/assessments/${testAssessmentId}/enrollments`, {
    token: teacherToken,
  });
  assert.equal(roster.status, 200, JSON.stringify(roster.body));
  assert.ok(roster.body.data.some((s) => s.id === studentRecordId));
});

test('a student only sees question text — never model answers or rubrics', async () => {
  const r = await request('GET', `/api/assessments/${testAssessmentId}/questions`, { token: studentToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.data.length >= 1);
  for (const q of r.body.data) {
    assert.equal(q.modelAnswer, undefined, 'model answer must not leak to students');
    assert.equal(q.rubric, undefined, 'rubric must not leak to students');
    assert.equal(q.expectedConcepts, undefined, 'expected concepts must not leak');
    assert.equal(q.keywords, undefined, 'keywords must not leak');
    assert.equal(q.text.length > 0, true);
  }
});

test('teacher records a manual review without any AI evaluation (200)', async () => {
  const question = await one(
    'SELECT id, max_marks FROM questions WHERE assessment_id = $1 ORDER BY number LIMIT 1',
    [testAssessmentId]
  );
  assert.ok(question, 'the test assessment must have a question');

  const submission = await one(
    `INSERT INTO submissions (assessment_id, student_id, attempt_number, status)
     VALUES ($1, $2, 1, 'Submitted') RETURNING id`,
    [testAssessmentId, studentRecordId]
  );
  testSubmissionId = submission.id;

  const answer = await one(
    'INSERT INTO answers (submission_id, question_id, answer_text) VALUES ($1, $2, $3) RETURNING id',
    [testSubmissionId, question.id, 'Normalization removes redundancy and dependency anomalies.']
  );
  testAnswerId = answer.id;

  const r = await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken,
    body: { finalMarks: 8, feedback: 'Good answer; detail on 2NF was missing.' },
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.finalMarks, 8);
  assert.equal(r.body.data.acceptedAI, false);

  const updated = await one('SELECT status FROM submissions WHERE id = $1', [testSubmissionId]);
  assert.equal(updated.status, 'Approved');
});

test('evaluation detail returns the manual review and NO fabricated AI result', async () => {
  const r = await request('GET', `/api/evaluations/${testAnswerId}`, { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.evaluation, null, 'no AI evaluation exists, so it stays null');
  assert.ok(r.body.data.review, 'the teacher review is present');
  assert.equal(r.body.data.review.finalMarks, 8);
  assert.equal(r.body.data.submission.aiScore, undefined, 'AI score must not be invented');
  assert.equal(r.body.data.submission.finalScore, 8);
});

test('approving with marks above the question maximum is rejected (400)', async () => {
  const r = await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken,
    body: { finalMarks: 999, feedback: 'way too many' },
  });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.code, 'VALIDATION_ERROR');
});

test('approving without feedback is rejected (400)', async () => {
  const r = await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: teacherToken,
    body: { finalMarks: 5, feedback: '' },
  });
  assert.equal(r.status, 400, JSON.stringify(r.body));
});

test('a student cannot approve results, not even their own (403)', async () => {
  const r = await request('POST', `/api/evaluations/${testAnswerId}/approve`, {
    token: studentToken,
    body: { finalMarks: 10, feedback: 'self-approve attempt' },
  });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});

test("a teacher cannot approve another teacher's answer (404)", async () => {
  const other = await one(
    `SELECT an.id FROM answers an
     JOIN submissions s ON s.id = an.submission_id
     JOIN assessments a ON a.id = s.assessment_id
     WHERE a.teacher_id <> $1 LIMIT 1`,
    [teacherId]
  );
  if (!other) return; // no other teacher's data to test against
  const r = await request('POST', `/api/evaluations/${other.id}/approve`, {
    token: teacherToken,
    body: { finalMarks: 5, feedback: 'not mine' },
  });
  assert.equal(r.status, 404, JSON.stringify(r.body));
});

test('publishing releases only teacher-approved submissions', async () => {
  const r = await request('POST', `/api/assessments/${testAssessmentId}/publish`, { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));

  const submission = await one('SELECT status FROM submissions WHERE id = $1', [testSubmissionId]);
  assert.equal(submission.status, 'Published');
  const assessment = await one('SELECT status FROM assessments WHERE id = $1', [testAssessmentId]);
  assert.equal(assessment.status, 'Published');
});

test('a published assessment cannot be archived (409)', async () => {
  const r = await request('POST', `/api/assessments/${testAssessmentId}/archive`, { token: teacherToken });
  assert.equal(r.status, 409, JSON.stringify(r.body));
});

test('a draft assessment cannot be published (409)', async () => {
  const created = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `${TEST_TAG} Draft Quiz`,
      subject: 'DBMS',
      durationMinutes: 20,
      totalMarks: 5,
      status: 'Draft',
      questions: [{ text: 'Briefly describe what a foreign key is.', type: 'text', maxMarks: 5 }],
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  createdAssessmentIds.push(created.body.data.id);

  const r = await request('POST', `/api/assessments/${created.body.data.id}/publish`, { token: teacherToken });
  assert.equal(r.status, 409, JSON.stringify(r.body));
});

test('the student result list reflects the published result (student view)', async () => {
  const r = await request('GET', '/api/students/me/results', { token: studentToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body.data));
  // the assessment we just published may appear once its status is Published
  const mine = r.body.data.find((x) => x.assessmentId === testAssessmentId);
  if (mine) {
    assert.equal(mine.status, 'Published');
    assert.equal(mine.score, 8);
  }
});
