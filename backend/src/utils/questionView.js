/**
 * Shared question mappers.
 *
 * These are the single source of truth for what a question looks like when it
 * leaves the API. The student view strips every teacher-only field (model
 * answers, expected concepts, keywords, rubric, hidden test cases) so answer
 * keys can never leak to a student.
 */

/** Columns (with nested rubric + test cases) shared by every question read. */
export const QUESTION_COLUMNS = `
  q.id, q.assessment_id, q.number, q.text, q.type, q.max_marks,
  q.model_answer, q.expected_concepts, q.keywords, q.language, q.starter_code,
  (
    SELECT json_agg(json_build_object(
      'id', rc.id, 'criteria', rc.criteria, 'marks', rc.marks
    ) ORDER BY rc.created_at)
    FROM rubric_criteria rc WHERE rc.question_id = q.id
  ) AS rubric,
  (
    SELECT json_agg(json_build_object(
      'id', tc.id, 'label', tc.label, 'input', tc.input,
      'expected_output', tc.expected_output, 'is_hidden', tc.is_hidden
    ) ORDER BY tc.created_at)
    FROM test_cases tc WHERE tc.question_id = q.id
  ) AS test_cases`;

/** Fold nested rubric + test cases into the normalised request shape. */
export function questionWritePayload(body) {
  return {
    text: body.text,
    type: body.type,
    maxMarks: body.maxMarks,
    modelAnswer: body.modelAnswer ?? '',
    expectedConcepts: body.expectedConcepts ?? [],
    keywords: body.keywords ?? [],
    language: body.language ?? null,
    starterCode: body.starterCode ?? null,
    rubric: body.rubric ?? [],
    testCases: body.testCases ?? [],
  };
}

/** Insert the rubric criteria + test cases that belong to a question. */
export async function insertRubricAndTests(db, questionId, payload) {
  for (const r of payload.rubric) {
    await db.query(
      'INSERT INTO rubric_criteria (question_id, criteria, marks) VALUES ($1, $2, $3)',
      [questionId, r.criteria, r.marks]
    );
  }
  for (const t of payload.testCases) {
    await db.query(
      `INSERT INTO test_cases (question_id, label, input, expected_output, is_hidden)
       VALUES ($1, $2, $3, $4, $5)`,
      [questionId, t.label, t.input, t.expectedOutput, Boolean(t.hidden)]
    );
  }
}

/** Insert a question belonging to `assessmentId` with the given display number. */
export async function insertQuestion(db, assessmentId, number, body) {
  const payload = questionWritePayload(body);
  const question = await db.one(
    `INSERT INTO questions
       (assessment_id, number, text, type, max_marks, model_answer, expected_concepts, keywords, language, starter_code)
     VALUES ($1, $2, $3, $4::question_type, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      assessmentId,
      number,
      payload.text,
      payload.type,
      payload.maxMarks,
      payload.modelAnswer,
      payload.expectedConcepts,
      payload.keywords,
      payload.language,
      payload.starterCode,
    ]
  );
  await insertRubricAndTests(db, question.id, payload);
  return question.id;
}

/** Rewrite a question's rubric criteria and test cases in place. */
export async function replaceRubricAndTests(db, questionId, payload) {
  await db.query('DELETE FROM rubric_criteria WHERE question_id = $1', [questionId]);
  await db.query('DELETE FROM test_cases WHERE question_id = $1', [questionId]);
  await insertRubricAndTests(db, questionId, payload);
}

/**
 * A rubric must add up to the question's maximum marks; otherwise scoring the
 * criteria separately would not agree with the question total.
 */
export function rubricMarksError(rubric, maxMarks) {
  if (!rubric?.length) return null;
  const sum = rubric.reduce((total, r) => total + Number(r.marks), 0);
  if (Math.abs(sum - Number(maxMarks)) > 0.001) {
    return `The rubric totals ${sum} marks but the question is worth ${maxMarks}.`;
  }
  return null;
}

/** Strip teacher-only fields before returning questions to students */
export function studentQuestionView(q) {
  return {
    id: q.id,
    assessmentId: q.assessment_id,
    number: Number(q.number),
    text: q.text,
    type: q.type,
    maxMarks: Number(q.max_marks),
    language: q.language ?? undefined,
    starterCode: q.starter_code ?? undefined,
    testCases: q.test_cases?.map((t) => ({
      id: t.id,
      label: t.label,
      input: t.is_hidden ? '[Hidden]' : t.input,
      expectedOutput: t.is_hidden ? '[Hidden]' : t.expected_output,
      hidden: Boolean(t.is_hidden),
    })) ?? [],
    modelAnswer: undefined,
    expectedConcepts: undefined,
    keywords: undefined,
    rubric: undefined,
  };
}

export function teacherQuestionView(q) {
  return {
    id: q.id,
    assessmentId: q.assessment_id,
    number: Number(q.number),
    text: q.text,
    type: q.type,
    maxMarks: Number(q.max_marks),
    modelAnswer: q.model_answer,
    expectedConcepts: q.expected_concepts ?? [],
    keywords: q.keywords ?? [],
    language: q.language ?? undefined,
    starterCode: q.starter_code ?? undefined,
    testCases: q.test_cases?.map((t) => ({
      id: t.id,
      label: t.label,
      input: t.input,
      expectedOutput: t.expected_output,
      hidden: Boolean(t.is_hidden),
    })) ?? [],
    rubric: q.rubric ?? [],
  };
}
