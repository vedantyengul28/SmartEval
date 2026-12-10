/**
 * Orchestrates AI evaluation for a stored answer and persists the suggestion.
 *
 * AI output is written ONLY to `ai_evaluations` / `rubric_scores` /
 * `test_results`. It never touches `teacher_reviews` or the published score, so
 * an AI suggestion can never be mistaken for a teacher-approved mark.
 */
import { many, one, query, tx } from '../config/db.js';
import { createError } from '../utils/response.js';
import { aiService } from './aiService.js';

const AI_ELIGIBLE_STATUSES = ['Submitted', 'Processing', 'AI Evaluated', 'Needs Review'];

function clamp(value, max) {
  const n = Number(value) || 0;
  return Math.max(0, Math.min(n, Number(max) || 0));
}

async function loadAnswer(answerId) {
  const answer = await one(
    `SELECT an.id, an.submission_id, an.question_id, an.answer_text, an.code, an.language,
            an.ocr_text, q.type, q.text AS question_text, q.max_marks, q.model_answer,
            q.expected_concepts, q.keywords
     FROM answers an
     JOIN questions q ON q.id = an.question_id
     WHERE an.id = $1`,
    [answerId]
  );
  if (!answer) throw createError('This answer could not be found.', 'NOT_FOUND');
  return answer;
}

/** Run the correct AI model for one answer and persist the result. */
export async function runAiForAnswer(answerId) {
  const answer = await loadAnswer(answerId);
  const maxMarks = Number(answer.max_marks);

  const isCode = answer.type === 'programming';

  // Handwritten sheets are read by OCR; refresh it first so a stale or garbage
  // transcript (e.g. from a sheet uploaded before the OCR model was fixed) does
  // not get semantic-scored. Failures keep whatever text is already stored.
  if (!isCode) {
    answer.ocr_text = await refreshOcrForAnswer(answer);
  }

  const rubricRows = await many(
    'SELECT id, criteria, marks FROM rubric_criteria WHERE question_id = $1 ORDER BY created_at',
    [answer.question_id]
  );
  const testRows = await many(
    'SELECT id, label, input, expected_output, is_hidden FROM test_cases WHERE question_id = $1 ORDER BY created_at',
    [answer.question_id]
  );

  let result;
  if (isCode) {
    result = await aiService.evaluateCode({
      language: answer.language || 'python',
      sourceCode: answer.code || '',
      maxMarks,
      testCases: testRows.map((t) => ({
        label: t.label,
        input: t.input,
        expectedOutput: t.expected_output,
        isHidden: t.is_hidden,
      })),
    });
  } else {
    result = await aiService.evaluateText({
      questionText: answer.question_text,
      modelAnswer: answer.model_answer || '',
      answerText: answer.answer_text || answer.ocr_text || '',
      expectedConcepts: answer.expected_concepts || [],
      keywords: answer.keywords || [],
      maxMarks,
      rubric: rubricRows.map((r) => ({
        criterionId: r.id,
        criteria: r.criteria,
        marks: Number(r.marks),
      })),
    });
  }

  return persistResult(answer, result, { rubricRows, testRows, isCode });
}

async function persistResult(answer, result, { rubricRows, testRows, isCode }) {
  const suggested = clamp(result.suggestedMarks, answer.max_marks);
  const confidence = Math.max(0, Math.min(Number(result.confidence) || 0, 1));
  const similarity = result.similarity !== undefined ? Math.max(0, Math.min(Number(result.similarity), 1)) : null;
  const model = result.model || result.engine || 'ai-service';

  return tx(async (db) => {
    const saved = await db.one(
      `INSERT INTO ai_evaluations
         (answer_id, suggested_marks, max_marks, confidence, similarity,
          matched_concepts, missing_concepts, feedback, model, evaluated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (answer_id) DO UPDATE SET
         suggested_marks = EXCLUDED.suggested_marks,
         max_marks = EXCLUDED.max_marks,
         confidence = EXCLUDED.confidence,
         similarity = EXCLUDED.similarity,
         matched_concepts = EXCLUDED.matched_concepts,
         missing_concepts = EXCLUDED.missing_concepts,
         feedback = EXCLUDED.feedback,
         model = EXCLUDED.model,
         evaluated_at = NOW()
       RETURNING id, suggested_marks, max_marks, confidence, similarity`,
      [
        answer.id,
        suggested,
        Number(answer.max_marks),
        confidence,
        similarity,
        result.matchedConcepts || [],
        result.missingConcepts || [],
        result.feedback || '',
        model,
      ]
    );

    // Replace any previous rubric/test detail for this evaluation.
    await db.query('DELETE FROM rubric_scores WHERE ai_evaluation_id = $1', [saved.id]);
    await db.query('DELETE FROM test_results WHERE ai_evaluation_id = $1', [saved.id]);

    if (!isCode && Array.isArray(result.rubric)) {
      const byId = new Map(rubricRows.map((r) => [r.id, r]));
      for (const item of result.rubric) {
        const criterion = item.criterionId ? byId.get(item.criterionId) : null;
        if (!criterion) continue;
        await db.query(
          `INSERT INTO rubric_scores (ai_evaluation_id, criterion_id, criteria, max_marks, score, comment)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            saved.id,
            criterion.id,
            criterion.criteria,
            Number(criterion.marks),
            clamp(item.score, criterion.marks),
            item.comment ?? '',
          ]
        );
      }
    }

    if (isCode && Array.isArray(result.testResults)) {
      const byLabel = new Map(testRows.map((t) => [t.label, t]));
      for (const item of result.testResults) {
        const testCase = byLabel.get(item.label);
        await db.query(
          `INSERT INTO test_results (ai_evaluation_id, test_case_id, label, passed, runtime_ms, is_hidden)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            saved.id,
            testCase?.id ?? null,
            item.label,
            Boolean(item.passed),
            Number(item.runtimeMs) || 0,
            testCase?.is_hidden ?? Boolean(item.isHidden),
          ]
        );
      }
    }

    // Advance the submission to AI Evaluated unless a teacher already acted.
    const submission = await db.one('SELECT status FROM submissions WHERE id = $1', [answer.submission_id]);
    if (submission && AI_ELIGIBLE_STATUSES.includes(submission.status)) {
      await db.query(
        "UPDATE submissions SET status = 'AI Evaluated'::evaluation_status WHERE id = $1",
        [answer.submission_id]
      );
      await db.query(
        `INSERT INTO status_history (submission_id, old_status, new_status, note)
         VALUES ($1, $2::evaluation_status, 'AI Evaluated'::evaluation_status, $3)`,
        [answer.submission_id, submission.status, `AI suggestion generated by ${model}`]
      );
    }

    await db.query(
      `INSERT INTO activity_log (type, title, detail)
       VALUES ('ai'::activity_type, $1, $2)`,
      ['AI evaluated an answer', `Suggested ${suggested}/${Number(answer.max_marks)} (${model})`]
    );

    return {
      answerId: answer.id,
      aiEvaluationId: saved.id,
      suggestedMarks: Number(saved.suggested_marks),
      maxMarks: Number(saved.max_marks),
      confidence: Number(saved.confidence),
      similarity: saved.similarity !== null ? Number(saved.similarity) : null,
      matchedConcepts: result.matchedConcepts || [],
      missingConcepts: result.missingConcepts || [],
      feedback: result.feedback || '',
      model,
    };
  });
}

/**
 * Re-transcribe every scanned page attached to an answer and store the combined
 * text. Returns the fresh transcript, or the existing `ocr_text` when there is
 * nothing to do or OCR fails (so evaluation can still proceed).
 */
async function refreshOcrForAnswer(answer) {
  if (process.env.AI_AUTO_OCR === 'false') return answer.ocr_text;
  const files = await many(
    'SELECT stored_path, original_name FROM uploaded_files WHERE answer_id = $1 ORDER BY created_at',
    [answer.id]
  );
  if (files.length === 0) return answer.ocr_text;

  const texts = [];
  let confidence = 0;
  for (const file of files) {
    try {
      const result = await aiService.ocr(file.stored_path, file.original_name);
      if (result.text) texts.push(result.text);
      confidence = Math.max(confidence, Number(result.confidence) || 0);
    } catch {
      // keep going — a single unreadable page must not abort the evaluation
    }
  }
  const text = texts.join('\n\n').trim();
  if (!text) return answer.ocr_text;

  await query('UPDATE answers SET ocr_text = $1, ocr_confidence = $2 WHERE id = $3', [
    text,
    confidence,
    answer.id,
  ]);
  return text;
}

/** Run AI for every answer in a submission. Returns per-answer summaries. */
export async function runAiForSubmission(submissionId) {
  const answers = await many('SELECT id FROM answers WHERE submission_id = $1 ORDER BY created_at', [submissionId]);
  if (answers.length === 0) throw createError('This submission has no answers.', 'NOT_FOUND');

  const results = [];
  for (const { id } of answers) {
    // eslint-disable-next-line no-await-in-loop
    results.push(await runAiForAnswer(id));
  }
  return results;
}

/**
 * Transcribe a scanned answer sheet with the OCR service and store the text on
 * the answer. Best-effort: callers should treat failures as non-fatal.
 */
export async function runOcrForAnswer(answerId, storedPath, filename) {
  const result = await aiService.ocr(storedPath, filename);
  await query('UPDATE answers SET ocr_text = $1, ocr_confidence = $2 WHERE id = $3', [
    result.text ?? '',
    result.confidence ?? 0,
    answerId,
  ]);
  return result;
}
