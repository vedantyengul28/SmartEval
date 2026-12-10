/**
 * Pure unit tests — no database required.
 *
 * They lock down the two rules that are easy to break silently:
 *   1. Students must never receive model answers, rubrics or hidden test cases.
 *   2. An AI suggestion must never be confused with a teacher-approved mark.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { studentQuestionView, teacherQuestionView, rubricMarksError } from '../src/utils/questionView.js';
import { mapAnswerRow } from '../src/utils/evaluationView.js';
import { schemas } from '../src/middleware/validate.js';
import { groupPages, extractRollCandidates, detectQuestionNumber, mapPagesToQuestions } from '../src/services/bulkProcessor.js';
import { inspectPdf, inspectImage } from '../src/utils/pdfSafety.js';

const rawQuestion = {
  id: 'q1',
  assessment_id: 'a1',
  number: '2',
  text: 'Explain normalization with examples.',
  type: 'text',
  max_marks: '10',
  model_answer: 'SECRET MODEL ANSWER',
  expected_concepts: ['1NF', '2NF'],
  keywords: ['normal form'],
  language: null,
  starter_code: null,
  rubric: [{ id: 'r1', criteria: 'Depth', marks: 10 }],
  test_cases: [
    { id: 't1', label: 'visible', input: '1 2', expected_output: '3', is_hidden: false },
    { id: 't2', label: 'hidden', input: 'SECRET IN', expected_output: 'SECRET OUT', is_hidden: true },
  ],
};

test('studentQuestionView strips every teacher-only field', () => {
  const view = studentQuestionView(rawQuestion);
  assert.equal(view.modelAnswer, undefined);
  assert.equal(view.rubric, undefined);
  assert.equal(view.expectedConcepts, undefined);
  assert.equal(view.keywords, undefined);

  const hidden = view.testCases.find((t) => t.hidden);
  assert.equal(hidden.input, '[Hidden]');
  assert.equal(hidden.expectedOutput, '[Hidden]');

  const visible = view.testCases.find((t) => !t.hidden);
  assert.equal(visible.input, '1 2');
  assert.equal(visible.expectedOutput, '3');
});

test('teacherQuestionView keeps the model answer, rubric and hidden tests', () => {
  const view = teacherQuestionView(rawQuestion);
  assert.equal(view.modelAnswer, 'SECRET MODEL ANSWER');
  assert.equal(view.rubric.length, 1);
  assert.equal(view.testCases.find((t) => t.hidden).input, 'SECRET IN');
});

test('rubricMarksError flags a rubric that does not add up to the question total', () => {
  assert.match(
    rubricMarksError([{ criteria: 'a', marks: 4 }, { criteria: 'b', marks: 5 }], 10),
    /totals 9/
  );
  assert.equal(rubricMarksError([{ criteria: 'a', marks: 4 }, { criteria: 'b', marks: 6 }], 10), null);
  assert.equal(rubricMarksError([], 10), null);
  assert.equal(rubricMarksError(undefined, 10), null);
});

test('mapAnswerRow keeps AI marks separate from teacher marks and derives status', () => {
  const base = {
    id: 'an1',
    submission_id: 's1',
    assessment_id: 'a1',
    assessment_title: 'DBMS',
    subject: 'DBMS',
    question_id: 'q1',
    question_number: 1,
    question_text: 'Q',
    question_type: 'text',
    max_marks: 10,
    student_id: 'st1',
    student_name: 'Aarav Shah',
    roll_no: '220101',
    submitted_at: new Date('2026-01-01T00:00:00Z'),
    submission_status: 'Needs Review',
    answer_text: 'x',
    code: null,
    language: null,
    ocr_text: null,
    ocr_confidence: null,
    scan_pages: null,
    ai_score: 8,
    confidence: 0.8,
    final_score: null,
    reviewed: false,
  };

  const unreviewed = mapAnswerRow(base);
  assert.equal(unreviewed.status, 'Needs Review');
  assert.equal(unreviewed.aiScore, 8);
  assert.equal(unreviewed.finalScore, undefined, 'no teacher mark before a review exists');

  const reviewed = mapAnswerRow({ ...base, final_score: 7.5, reviewed: true });
  assert.equal(reviewed.status, 'Approved');
  assert.equal(reviewed.finalScore, 7.5);
  assert.equal(reviewed.aiScore, 8, 'the AI suggestion stays available but separate');
});

test('assessment.create rejects a payload without a title', () => {
  const result = schemas.assessment.create.safeParse({ subject: 'DBMS', durationMinutes: 30, totalMarks: 10 });
  assert.equal(result.success, false);
});

test('assessment.create accepts the create-wizard payload', () => {
  const result = schemas.assessment.create.safeParse({
    title: 'OS Unit Test',
    subject: 'Operating Systems',
    description: '',
    durationMinutes: 45,
    totalMarks: 15,
    questions: [
      {
        text: 'Explain paging in detail with a diagram.',
        type: 'handwritten',
        maxMarks: 15,
        rubric: [{ criteria: 'Depth', marks: 15 }],
      },
    ],
  });
  assert.equal(result.success, true, JSON.stringify(result.error?.issues));
});

test('question.create requires a valid assessment id', () => {
  const bad = schemas.question.create.safeParse({
    assessmentId: 'not-a-uuid',
    text: 'Explain normalization with examples.',
    type: 'text',
    maxMarks: 10,
  });
  assert.equal(bad.success, false);

  const good = schemas.question.create.safeParse({
    assessmentId: '11111111-1111-1111-1111-111111111111',
    text: 'Explain normalization with examples.',
    type: 'text',
    maxMarks: 10,
  });
  assert.equal(good.success, true, JSON.stringify(good.error?.issues));
});

test('review.approve requires feedback from the teacher', () => {
  const noFeedback = schemas.review.approve.safeParse({ finalMarks: 8, feedback: '' });
  assert.equal(noFeedback.success, false);

  const ok = schemas.review.approve.safeParse({ finalMarks: 8, feedback: 'Well explained.' });
  assert.equal(ok.success, true);
  assert.equal(ok.data.acceptedAI, false, 'acceptedAI defaults to false');
});

const bulkPage = (n, rolls) => ({ id: `p${n}`, pageNumber: n, rolls, text: '', confidence: 0.5 });

test('extractRollCandidates keeps roll-shaped tokens and drops short numbers', () => {
  const found = extractRollCandidates('Roll No 21BCS0001  Date 12/09  Marks 45  Code CS21B001');
  assert.ok(found.includes('21BCS0001'));
  assert.ok(found.includes('CS21B001'));
  assert.ok(!found.includes('12'), 'a 2-digit date fragment is not a roll number');
  assert.ok(!found.includes('45'), 'a 2-digit mark is not a roll number');
});

test('groupPages attaches roll-less pages to the student they follow', () => {
  const groups = groupPages([bulkPage(1, ['21BCS0001']), bulkPage(2, []), bulkPage(3, ['21BCS0002'])]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].roll, '21BCS0001');
  assert.equal(groups[0].pages.length, 2, 'the roll-less continuation page joins the previous sheet');
  assert.equal(groups[0].repeated, false);
  assert.equal(groups[1].pages.length, 1);
});

test('groupPages does not flag a roll repeated on consecutive pages', () => {
  const groups = groupPages([bulkPage(1, ['21BCS0001']), bulkPage(2, ['21BCS0001']), bulkPage(3, ['21BCS0001'])]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].repeated, false, 'a header repeated on every page is a normal sheet');
});

test('groupPages flags a roll that resumes after another student', () => {
  const groups = groupPages([bulkPage(1, ['21BCS0001']), bulkPage(2, ['21BCS0002']), bulkPage(3, ['21BCS0001'])]);
  const a = groups.find((g) => g.roll === '21BCS0001');
  const b = groups.find((g) => g.roll === '21BCS0002');
  assert.equal(a.repeated, true, 'an interleaved duplicate roll must be flagged, never merged silently');
  assert.equal(b.repeated, false);
});

test('inspectPdf accepts a well-formed PDF', () => {
  const head = Buffer.from('%PDF-1.7\n1 0 obj ...', 'latin1');
  const tail = Buffer.from('...\nstartxref\n123\n%%EOF', 'latin1');
  assert.equal(inspectPdf(head, tail).ok, true);
});

test('inspectPdf rejects a file that is not really a PDF', () => {
  const result = inspectPdf(Buffer.from('this is a text file'), Buffer.from('just some bytes'));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'PDF_CORRUPTED');
});

test('inspectPdf rejects a truncated (corrupted) PDF', () => {
  const result = inspectPdf(Buffer.from('%PDF-1.7\n'), Buffer.from('1 0 obj ... no end marker'));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'PDF_CORRUPTED');
});

test('inspectPdf rejects a password-protected PDF', () => {
  const head = Buffer.from('%PDF-1.6\n3 0 obj << /Filter /Standard >>', 'latin1');
  const tail = Buffer.from('trailer << /Encrypt 3 0 R /Root 1 0 R >>\n%%EOF', 'latin1');
  const result = inspectPdf(head, tail);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'PDF_PASSWORD_PROTECTED');
});

test('inspectImage accepts PNG/JPEG magic and rejects everything else', () => {
  assert.equal(inspectImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).ok, true);
  assert.equal(inspectImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0])).ok, true);
  const bad = inspectImage(Buffer.from('not an image'));
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'INVALID_IMAGE');
});

const question = (n) => ({ id: `q${n}`, number: String(n) });
const answerPage = (n, text) => ({ id: `p${n}`, pageNumber: n, text, confidence: 0.5 });

test('detectQuestionNumber reads explicit question markers only', () => {
  assert.equal(detectQuestionNumber('Q1. Explain normalization.'), 1);
  assert.equal(detectQuestionNumber('Question 2: Describe paging'), 2);
  assert.equal(detectQuestionNumber('Ans 3 — deadlock'), 3);
  assert.equal(detectQuestionNumber('Answer 4:'), 4);
  assert.equal(detectQuestionNumber('1. This is just a list item'), null, 'a bare number is not a question marker');
  assert.equal(detectQuestionNumber(''), null);
  assert.equal(detectQuestionNumber(null), null);
});

test('mapPagesToQuestions links marked pages and continues roll-less pages', () => {
  const questions = [question(1), question(2), question(3)];
  const { assignments, flagged } = mapPagesToQuestions(
    [answerPage(1, 'Q1. Answer one'), answerPage(2, 'continued writing with no marker'), answerPage(3, 'Q2. Answer two')],
    questions
  );
  assert.deepEqual(assignments, ['q1', 'q1', 'q2'], 'an unmarked page continues the question before it');
  assert.deepEqual(flagged, [false, false, false]);
});

test('mapPagesToQuestions flags a page whose question cannot be determined', () => {
  const questions = [question(1), question(2)];
  const { assignments, flagged } = mapPagesToQuestions([answerPage(1, 'no marker here'), answerPage(2, 'Q2. Answer two')], questions);
  assert.equal(flagged[0], true, 'a page before the first marker must be flagged, never guessed silently');
  assert.equal(assignments[1], 'q2');
});

test('mapPagesToQuestions falls back to position only when the counts line up', () => {
  const questions = [question(1), question(2)];
  const aligned = mapPagesToQuestions([answerPage(1, 'first answer'), answerPage(2, 'second answer')], questions);
  assert.deepEqual(aligned.assignments, ['q1', 'q2']);
  assert.deepEqual(aligned.flagged, [false, false]);

  const mismatched = mapPagesToQuestions([answerPage(1, 'only page')], questions);
  assert.equal(mismatched.flagged[0], true, 'a count mismatch is a guess and must be flagged');
});
