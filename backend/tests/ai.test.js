9/**
 * AI/ML integration test.
 *
 * Proves the Node backend can call the FastAPI AI service and persist a real AI
 * suggestion into `ai_evaluations`, while keeping it separate from the teacher
 * review. The suite SKIPS itself (rather than failing) when the AI service is
 * not running, so `npm test` stays green on a machine without it — start the
 * service with `python -m uvicorn app.main:app --port 8000` in `ai-service/`.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import app from '../src/app.js';
import pool, { one, query } from '../src/config/db.js';

// Make bulk processing deterministic here: POST /bulk-jobs normally kicks OCR
// off asynchronously, so we disable the auto-run and drive it explicitly.
process.env.AI_AUTO_OCR = 'false';

const AI_URL = (process.env.AI_SERVICE_URL ?? 'http://localhost:8000').replace(/\/$/, '');

// A real handwritten-style scan containing the roll number below. TrOCR reads
// it exactly, which lets us assert genuine (non-simulated) transcription.
const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'rollnumber.png');
const STUDENT_ROLL = '21BCS0001';

let aiUp = false;
try {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  const res = await fetch(`${AI_URL}/health`, { signal: controller.signal });
  aiUp = res.ok;
  clearTimeout(timer);
} catch {
  aiUp = false;
}

const SKIP = aiUp ? false : 'AI service is not running (start ai-service: python -m uvicorn app.main:app --port 8000)';

const RUN = Date.now();
const TEACHER_EMAIL = `ai-teacher-${RUN}@smarteval.test`;
const STUDENT_EMAIL = `ai-student-${RUN}@smarteval.test`;
const PASSWORD = 'aitest1234';

let server;
let baseUrl;
let teacherToken;
let studentToken;
let studentRecordId;
let assessmentId;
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

before(async () => {
  if (!aiUp) return;
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const teacher = await request('POST', '/api/auth/register', {
    body: { name: 'AI Teacher', email: TEACHER_EMAIL, password: PASSWORD, role: 'teacher' },
  });
  const student = await request('POST', '/api/auth/register', {
    body: { name: 'AI Student', email: STUDENT_EMAIL, password: PASSWORD, role: 'student' },
  });
  assert.equal(teacher.status, 201, JSON.stringify(teacher.body));
  assert.equal(student.status, 201, JSON.stringify(student.body));
  teacherToken = teacher.body.data.token;
  studentToken = student.body.data.token;

  const row = await one(
    'SELECT st.id FROM students st JOIN users u ON u.id = st.user_id WHERE u.email = $1',
    [STUDENT_EMAIL]
  );
  studentRecordId = row.id;

  // Give the student a roll number that matches the OCR fixture so the bulk
  // pipeline can link the scanned sheet back to them.
  await query('UPDATE students SET roll_no = $1 WHERE id = $2', [STUDENT_ROLL, studentRecordId]);
});

after(async () => {
  if (!aiUp) return;
  if (assessmentId) await query('DELETE FROM assessments WHERE id = $1', [assessmentId]);
  await query('DELETE FROM users WHERE email IN ($1, $2)', [TEACHER_EMAIL, STUDENT_EMAIL]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('the AI service reports the semantic model as available', { skip: SKIP }, async () => {
  const health = await (await fetch(`${AI_URL}/health`)).json();
  assert.equal(health.status, 'ok');
  assert.ok(health.models.semantic.enabled, 'semantic model should be enabled');
});

test('teacher creates a graded question with rubric, then assigns a student', { skip: SKIP }, async () => {
  const created = await request('POST', '/api/assessments', {
    token: teacherToken,
    body: {
      title: `AI OS Quiz ${RUN}`,
      subject: 'Operating Systems',
      durationMinutes: 30,
      totalMarks: 10,
      questions: [
        {
          text: 'Explain process scheduling in operating systems.',
          type: 'text',
          maxMarks: 10,
          modelAnswer: 'A scheduler selects which process runs next and gives it the CPU.',
          expectedConcepts: ['scheduler selects process', 'process gets CPU'],
          keywords: ['scheduler', 'process'],
          rubric: [
            { criteria: 'Definition of scheduling', marks: 6 },
            { criteria: 'Example or algorithm', marks: 4 },
          ],
        },
      ],
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assessmentId = created.body.data.id;

  const enroll = await request('POST', `/api/assessments/${assessmentId}/enroll`, {
    token: teacherToken,
    body: { studentIds: [studentRecordId] },
  });
  assert.equal(enroll.status, 201, JSON.stringify(enroll.body));
});

test('student submits a text answer', { skip: SKIP }, async () => {
  const qs = await request('GET', `/api/assessments/${assessmentId}/questions`, { token: teacherToken });
  const questionId = qs.body.data[0].id;

  const submitted = await request('POST', `/api/assessments/${assessmentId}/submit`, {
    token: studentToken,
    body: {
      answers: {
        [questionId]: {
          text: 'The CPU picks the next process to execute using a scheduling algorithm.',
        },
      },
    },
  });
  assert.equal(submitted.status, 201, JSON.stringify(submitted.body));

  const list = await request('GET', `/api/submissions?assessmentId=${assessmentId}`, { token: teacherToken });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  answerId = list.body.data[0].id;
  assert.ok(answerId, 'the submission should have an answer');
});

test('re-evaluate returns a real AI suggestion and stores it', { skip: SKIP }, async () => {
  const re = await request('POST', `/api/evaluations/${answerId}/re-evaluate`, { token: teacherToken });
  assert.equal(re.status, 200, JSON.stringify(re.body));
  assert.ok(re.body.data.suggestedMarks >= 0, 'a numeric suggestion is expected');
  assert.ok(Array.isArray(re.body.data.matchedConcepts));
  assert.match(re.body.data.model, /MiniLM/i);
});

test('the AI suggestion is visible but the teacher review is still empty', { skip: SKIP }, async () => {
  const detail = await request('GET', `/api/evaluations/${answerId}`, { token: teacherToken });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.ok(detail.body.data.evaluation, 'an AI evaluation should be present');
  assert.equal(detail.body.data.review, null, 'no teacher review exists yet');
  assert.ok(detail.body.data.evaluation.suggestedMarks >= 0);
});

test('the student cannot see the AI suggestion before the teacher approves', { skip: SKIP }, async () => {
  const detail = await request('GET', `/api/students/me/assessments/${assessmentId}`, { token: studentToken });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  const body = JSON.stringify(detail.body);
  assert.equal(body.includes('suggestedMarks'), false, 'AI marks must never leak to the student');
  assert.equal(body.includes('modelAnswer'), false, 'model answer must never leak to the student');
});

test('the OCR endpoint transcribes a real scan (no simulation)', { skip: SKIP }, async () => {
  const buffer = await readFile(FIXTURE);
  const form = new FormData();
  form.append('file', new Blob([buffer]), 'rollnumber.png');

  const res = await fetch(`${AI_URL}/ocr`, { method: 'POST', body: form });
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.ok(
    out.text.includes(STUDENT_ROLL),
    `expected the roll number to be transcribed, got: ${JSON.stringify(out.text)}`
  );
  assert.ok(out.confidence > 0, 'a real confidence score is expected');
  assert.match(out.engine, /trocr/i, 'the OCR engine must be TrOCR');
});

test('teacher bulk-uploads a scan and the pipeline detects the roll number', { skip: SKIP }, async () => {
  const buffer = await readFile(FIXTURE);
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: 'image/png' }), 'class-sheet.png');
  form.append('assessmentTitle', `AI OS Quiz ${RUN}`);

  const uploadRes = await fetch(`${baseUrl}/api/bulk-jobs`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: form,
  });
  const uploadText = await uploadRes.text();
  assert.equal(uploadRes.status, 201, uploadText);
  const created = JSON.parse(uploadText).data;
  assert.ok(created.id, 'a bulk job should be created');

  // OCR runs asynchronously on upload; drive it deterministically here.
  const processed = await request('POST', `/api/bulk-jobs/${created.id}/process`, { token: teacherToken });
  assert.equal(processed.status, 200, JSON.stringify(processed.body));
  assert.ok(processed.body.data.processedPages >= 1, 'at least one page must be OCR-processed');

  const file = await one(
    'SELECT detected_roll_no, student_id, status FROM bulk_job_files WHERE job_id = $1',
    [created.id]
  );
  assert.equal(file.detected_roll_no, STUDENT_ROLL, 'the roll number must be detected from the scan');
  assert.equal(file.student_id, studentRecordId, 'the sheet must be linked to the enrolled student');
});
