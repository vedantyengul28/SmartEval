/**
 * Shared teacher-side evaluation helpers.
 *
 * In SmartEval a "review unit" is a single answer (one student, one question),
 * which is what the evaluation workspace and the review queue operate on. The
 * `id` exposed to the frontend is therefore the answer id — the same key
 * `teacher_reviews` and `ai_evaluations` are stored against.
 *
 * AI suggestions (`ai_evaluations`) and teacher decisions (`teacher_reviews`)
 * are always returned as separate fields so an AI number can never be mistaken
 * for a teacher-approved mark.
 */
import { many, one } from '../config/db.js';
import { QUESTION_COLUMNS, teacherQuestionView } from './questionView.js';

/** Statuses that still need a teacher decision. */
export const REVIEW_QUEUE_STATUSES = ['Submitted', 'Processing', 'AI Evaluated', 'Needs Review'];

const ANSWER_COLUMNS = `
  an.id,
  s.id AS submission_id,
  s.assessment_id,
  a.title AS assessment_title,
  a.subject,
  an.question_id,
  q.number AS question_number,
  q.text AS question_text,
  q.type AS question_type,
  q.max_marks,
  s.student_id,
  u.name AS student_name,
  st.roll_no,
  s.submitted_at,
  s.status AS submission_status,
  an.answer_text,
  an.code,
  an.language,
  an.ocr_text,
  an.ocr_confidence,
  -- Scans for this answer come from two sources: online uploads linked directly
  -- to the answer, and offline bulk pages linked to the answer's submission and
  -- question. Both are exposed as ids the authenticated /files/:id route streams.
  ARRAY(
    SELECT src.id::text
    FROM (
      SELECT f.id, f.created_at AS ts, 0 AS seq
      FROM uploaded_files f WHERE f.answer_id = an.id
      UNION ALL
      SELECT p.id, p.created_at AS ts, p.page_number AS seq
      FROM bulk_pages p
      WHERE p.submission_id = an.submission_id AND p.question_id = an.question_id
    ) src
    ORDER BY src.ts, src.seq
  ) AS scan_pages,
  ae.suggested_marks AS ai_score,
  ae.confidence,
  tr.final_marks AS final_score,
  (tr.id IS NOT NULL) AS reviewed`;

const ANSWER_JOINS = `
  FROM answers an
  JOIN submissions s ON s.id = an.submission_id
  JOIN assessments a ON a.id = s.assessment_id
  JOIN questions q ON q.id = an.question_id
  JOIN students st ON st.id = s.student_id
  JOIN users u ON u.id = st.user_id
  LEFT JOIN ai_evaluations ae ON ae.answer_id = an.id
  LEFT JOIN teacher_reviews tr ON tr.answer_id = an.id`;

/** Map one answer row to the frontend `Submission` shape. */
export function mapAnswerRow(row) {
  return {
    id: row.id,
    assessmentId: row.assessment_id,
    assessmentTitle: row.assessment_title,
    subject: row.subject,
    questionId: row.question_id,
    questionNumber: Number(row.question_number),
    questionText: row.question_text,
    questionType: row.question_type,
    studentId: row.student_id,
    studentName: row.student_name,
    rollNo: row.roll_no,
    submittedAt: row.submitted_at.toISOString(),
    // A reviewed answer is 'Approved'; otherwise mirror the submission status.
    status: row.reviewed ? 'Approved' : row.submission_status,
    maxMarks: Number(row.max_marks),
    aiScore: row.ai_score !== null && row.ai_score !== undefined ? Number(row.ai_score) : undefined,
    finalScore: row.final_score !== null && row.final_score !== undefined ? Number(row.final_score) : undefined,
    confidence: row.confidence !== null && row.confidence !== undefined ? Number(row.confidence) : undefined,
    answerText: row.answer_text ?? undefined,
    code: row.code ?? undefined,
    language: row.language ?? undefined,
    ocrText: row.ocr_text ?? undefined,
    ocrConfidence: row.ocr_confidence !== null && row.ocr_confidence !== undefined ? Number(row.ocr_confidence) : undefined,
    scanPages: row.scan_pages?.length ? row.scan_pages : undefined,
  };
}

/** All answers across a teacher's assessments, with optional filters. */
export async function listTeacherAnswers(teacherId, filters = {}) {
  const {
    search = '',
    status = 'All',
    assessmentId = 'All',
    type = 'All',
    studentId = 'All',
    queueOnly = false,
  } = filters;
  const q = `%${String(search).trim().toLowerCase()}%`;

  const rows = await many(
    `SELECT ${ANSWER_COLUMNS}
     ${ANSWER_JOINS}
     WHERE a.teacher_id = $1
       AND ($2 = 'All' OR s.assessment_id::text = $2)
       AND ($3 = 'All' OR (CASE WHEN tr.id IS NOT NULL THEN 'Approved' ELSE s.status::text END) = $3)
       AND ($4 = 'All' OR q.type::text = $4)
       AND ($5 = 'All' OR s.student_id::text = $5)
       AND ($6 = '%%' OR LOWER(u.name) LIKE $6 OR LOWER(st.roll_no) LIKE $6
            OR LOWER(q.text) LIKE $6 OR LOWER(a.title) LIKE $6)
       AND ($7 = FALSE OR (tr.id IS NULL AND s.status::text = ANY($8::text[])))
     ORDER BY ae.confidence ASC NULLS FIRST, s.submitted_at ASC`,
    [teacherId, assessmentId, status, type, studentId, q, queueOnly, REVIEW_QUEUE_STATUSES]
  );

  return rows.map(mapAnswerRow);
}

/** Answers awaiting a teacher decision, lowest AI confidence first. */
export function loadReviewQueue(teacherId) {
  return listTeacherAnswers(teacherId, { queueOnly: true });
}

/** Load the full evaluation workspace payload for one answer. */
export async function loadEvaluationDetail(answerId, teacherId) {
  const row = await one(
    `SELECT ${ANSWER_COLUMNS}
     ${ANSWER_JOINS}
     WHERE an.id = $1 AND a.teacher_id = $2`,
    [answerId, teacherId]
  );
  if (!row) return null;

  const questionRow = await one(
    `SELECT ${QUESTION_COLUMNS} FROM questions q WHERE q.id = $1`,
    [row.question_id]
  );

  const aiRow = await one('SELECT * FROM ai_evaluations WHERE answer_id = $1', [answerId]);
  let evaluation = null;
  if (aiRow) {
    const rubricScores = await many(
      `SELECT criterion_id, criteria, max_marks, score, comment
       FROM rubric_scores WHERE ai_evaluation_id = $1`,
      [aiRow.id]
    );
    const testResults = await many(
      `SELECT id, label, passed, runtime_ms, is_hidden
       FROM test_results WHERE ai_evaluation_id = $1`,
      [aiRow.id]
    );
    evaluation = {
      submissionId: answerId,
      suggestedMarks: Number(aiRow.suggested_marks),
      maxMarks: Number(aiRow.max_marks),
      confidence: Number(aiRow.confidence),
      similarity: aiRow.similarity !== null ? Number(aiRow.similarity) : 0,
      matchedConcepts: aiRow.matched_concepts ?? [],
      missingConcepts: aiRow.missing_concepts ?? [],
      feedback: aiRow.feedback ?? '',
      rubric: rubricScores.map((r) => ({
        criterionId: r.criterion_id,
        criteria: r.criteria,
        maxMarks: Number(r.max_marks),
        score: Number(r.score),
        comment: r.comment ?? '',
      })),
      model: aiRow.model ?? '',
      evaluatedAt: aiRow.evaluated_at.toISOString(),
      testResults: testResults.map((t) => ({
        id: t.id,
        label: t.label,
        passed: Boolean(t.passed),
        runtimeMs: t.runtime_ms !== null ? Number(t.runtime_ms) : 0,
        hidden: Boolean(t.is_hidden),
      })),
    };
  }

  const reviewRow = await one(
    `SELECT tr.final_marks, tr.feedback, tr.comments, tr.accepted_ai, tr.reviewed_at, u.name AS reviewer_name
     FROM teacher_reviews tr
     JOIN users u ON u.id = tr.reviewer_id
     WHERE tr.answer_id = $1`,
    [answerId]
  );
  const review = reviewRow
    ? {
        finalMarks: Number(reviewRow.final_marks),
        feedback: reviewRow.feedback ?? '',
        comments: reviewRow.comments ?? '',
        reviewedBy: reviewRow.reviewer_name,
        reviewedAt: reviewRow.reviewed_at.toISOString(),
        acceptedAI: Boolean(reviewRow.accepted_ai),
      }
    : null;

  const queue = await loadReviewQueue(teacherId);
  const index = queue.findIndex((item) => item.id === answerId);
  const queueMeta = {
    position: index >= 0 ? index + 1 : 0,
    total: queue.length,
    prevId: index > 0 ? queue[index - 1].id : null,
    nextId: index >= 0 && index < queue.length - 1 ? queue[index + 1].id : null,
  };

  // Offline answer sheets: expose each scanned page with its current question so
  // the teacher can correct the mapping, plus the assessment's questions to map
  // to. Online answers simply return empty lists.
  const pageRows = await many(
    `SELECT p.id, p.page_number, p.question_id, p.ocr_text, p.ocr_confidence, p.status, f.original_name
     FROM bulk_pages p
     JOIN bulk_job_files f ON f.id = p.file_id
     WHERE p.submission_id = $1
     ORDER BY p.page_number`,
    [row.submission_id]
  );
  const questionRows = await many(
    'SELECT id, number, text FROM questions WHERE assessment_id = $1 ORDER BY number',
    [row.assessment_id]
  );

  return {
    submission: mapAnswerRow(row),
    question: teacherQuestionView(questionRow),
    evaluation,
    review,
    queue: queueMeta,
    pages: pageRows.map((p) => ({
      id: p.id,
      pageNumber: p.page_number,
      questionId: p.question_id ?? null,
      ocrText: p.ocr_text ?? '',
      ocrConfidence: Number(p.ocr_confidence) || 0,
      status: p.status,
      fileName: p.original_name,
    })),
    assessmentQuestions: questionRows.map((q) => ({
      id: q.id,
      number: Number(q.number),
      text: q.text,
    })),
  };
}
