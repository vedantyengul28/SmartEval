/**
 * End-to-end workflow test: one teacher + two students, against the real
 * Express app and PostgreSQL. It proves the teacher-to-student connection that
 * was reported as broken:
 *
 *   create assessment (auto-assigns every student) -> student A and B see it ->
 *   teacher removes student B -> student B no longer sees it -> student A
 *   submits -> teacher approves -> teacher publishes -> student A sees the
 *   published result (and only then).
 *
 * Every record is tagged with a per-run suffix and removed in the `after` hook.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';

const RUN = Date.now();
const TEACHER_EMAIL = `wf-teacher-${RUN}@smarteval.test`;
const STUDENT_A_EMAIL = `wf-student-a-${RUN}@smarteval.test`;
const STUDENT_B_EMAIL = `wf-student-b-${RUN}@smarteval.test`;
const PASSWORD = 'workflow1234';

let server;
let baseUrl;
let teacherToken;
let studentAToken;
let studentBToken;
let studentARecordId;
let studentBRecordId;
let assessmentId;
let questionId;
let answerId;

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

async function register(name, email, role) {
  const r = await request('POST', '/api/auth/register', {
    body: { name, email, password: PASSWORD, role },
  });
  assert.equal(r.status, 201, `register ${email} -> ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.data;
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const teacher = await register('Workflow Teacher', TEACHER_EMAIL, 'teacher');
  const studentA = await register('Workflow Student A', STUDENT_A_EMAIL, 'student');
  const studentB = await register('Workflow Student B', STUDENT_B_EMAIL, 'student');
  teacherToken = teacher.token;
  studentAToken = studentA.token;
  studentBToken = studentB.token;

  const stuRow = await one(
    'SELECT st.id FROM students st JOIN users u ON u.id = st.user_id WHERE u.email = $1',
    [STUDENT_A_EMAIL]
  );
  studentARecordId = stuRow.id;

  const stuBRow = await one(
    'SELECT st.id FROM students st JOIN users u ON u.id = st.user_id WHERE u.email = $1',
    [STUDENT_B_EMAIL]
  );
  studentBRecordId = stuBRow.id;
});

after(async () => {
  if (assessmentId) await query('DELETE FROM assessments WHERE id = $1', [assessmentId]);
  await query('DELETE FROM users WHERE email IN ($1, $2, $3)', [TEACHER_EMAIL, STUDENT_A_EMAIL, STUDENT_B_EMAIL]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('teacher creates an assessment with one question (201)', async () => {
  const r = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `WF OS Quiz ${RUN}`,
      subject: 'Operating Systems',
      description: 'workflow test',
      durationMinutes: 30,
      totalMarks: 10,
      questions: [
        { text: 'Explain process scheduling in operating systems.', type: 'text', maxMarks: 10, modelAnswer: 'A scheduler selects which process runs next.' },
      ],
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assessmentId = r.body.data.id;

  const qs = await request('GET', `/api/assessments/${assessmentId}/questions`, { token: teacherToken });
  assert.equal(qs.status, 200, JSON.stringify(qs.body));
  questionId = qs.body.data[0].id;
  assert.ok(questionId, 'the assessment must have a question');
});

test('a new assessment is auto-assigned to every student', async () => {
  const a = await request('GET', '/api/students/me/assessments', { token: studentAToken });
  assert.equal(a.status, 200, JSON.stringify(a.body));
  assert.ok(a.body.data.some((x) => x.assessmentId === assessmentId), 'student A must see the auto-assigned assessment');

  const b = await request('GET', '/api/students/me/assessments', { token: studentBToken });
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.ok(b.body.data.some((x) => x.assessmentId === assessmentId), 'student B must see the auto-assigned assessment');
});

test('teacher can remove student B from the assessment (200)', async () => {
  const r = await request('DELETE', `/api/assessments/${assessmentId}/enroll/${studentBRecordId}`, {
    token: teacherToken,
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test('student A now sees the assigned assessment', async () => {
  const r = await request('GET', '/api/students/me/assessments', { token: studentAToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const found = r.body.data.find((a) => a.assessmentId === assessmentId);
  assert.ok(found, 'student A must see the assigned assessment');
});

test('student B still cannot see the assessment', async () => {
  const r = await request('GET', '/api/students/me/assessments', { token: studentBToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.some((a) => a.assessmentId === assessmentId), false);
});

test('student A can open the assessment, student B is refused', async () => {
  const ok = await request('GET', `/api/students/me/assessments/${assessmentId}`, { token: studentAToken });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  const denied = await request('GET', `/api/students/me/assessments/${assessmentId}`, { token: studentBToken });
  assert.equal(denied.status, 404, JSON.stringify(denied.body));
});

test('student A submits answers (201)', async () => {
  const r = await request('POST', `/api/assessments/${assessmentId}/submit`, {
    token: studentAToken,
    body: { answers: { [questionId]: { text: 'The scheduler decides the next process to run.' } } },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
});

test('the teacher can see the new submission', async () => {
  const r = await request('GET', `/api/submissions?assessmentId=${assessmentId}`, { token: teacherToken });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.length, 1);
  assert.equal(r.body.data[0].studentId, studentARecordId);
  answerId = r.body.data[0].id;
});

test('before review the student result stays hidden', async () => {
  const r = await request('GET', '/api/students/me/assessments', { token: studentAToken });
  const found = r.body.data.find((a) => a.assessmentId === assessmentId);
  assert.equal(found.status, 'Evaluating');
  assert.equal(found.score, undefined, 'no score before the teacher approves and publishes');
});

test('teacher approves the answer and then publishes results', async () => {
  const approve = await request('POST', `/api/evaluations/${answerId}/approve`, {
    token: teacherToken,
    body: { finalMarks: 8, feedback: 'Good, mention the algorithms too.' },
  });
  assert.equal(approve.status, 200, JSON.stringify(approve.body));

  const publish = await request('POST', `/api/assessments/${assessmentId}/publish`, { token: teacherToken });
  assert.equal(publish.status, 200, JSON.stringify(publish.body));
});

test('student A now sees the published result with a score', async () => {
  const r = await request('GET', '/api/students/me/assessments', { token: studentAToken });
  const found = r.body.data.find((a) => a.assessmentId === assessmentId);
  assert.ok(found, 'the assessment is still assigned');
  assert.equal(found.status, 'Result Published');
  assert.equal(found.score, 8);
});

test('student B cannot access student A result (not assigned)', async () => {
  const detail = await request('GET', `/api/students/me/assessments/${assessmentId}`, { token: studentBToken });
  assert.equal(detail.status, 404, JSON.stringify(detail.body));
});
