import { Router } from 'express';
import { one, query, tx } from '../config/db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';
import { listTeacherAnswers, loadEvaluationDetail, loadReviewQueue } from '../utils/evaluationView.js';
import { runAiForAnswer, runAiForSubmission } from '../services/aiRunner.js';
import { aiService } from '../services/aiService.js';

const router = Router();
router.use(authenticate, requireRole('teacher'), mediumLimiter);

/** GET /api/evaluations/queue — answers awaiting a teacher decision */
router.get('/queue', async (req, res, next) => {
  try {
    res.json(createSuccess(await loadReviewQueue(req.user.id)));
  } catch (err) {
    next(err);
  }
});

/** GET /api/evaluations/:submissionId — the workspace for one answer */
router.get('/:submissionId', async (req, res, next) => {
  try {
    const detail = await loadEvaluationDetail(req.params.submissionId, req.user.id);
    if (!detail) return next(createError('This submission could not be found.', 'NOT_FOUND'));
    res.json(createSuccess(detail));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/evaluations/:submissionId/approve — record the teacher's final
 * decision for one answer. AI suggestions stay in `ai_evaluations`; only a
 * teacher review can move a submission towards publication.
 */
router.post('/:submissionId/approve', validate(schemas.review.approve), async (req, res, next) => {
  try {
    const answerId = req.params.submissionId;
    const { finalMarks, feedback, comments, acceptedAI } = req.body;

    const answer = await one(
      `SELECT an.id, an.submission_id, q.max_marks, a.id AS assessment_id, a.title AS assessment_title
       FROM answers an
       JOIN questions q ON q.id = an.question_id
       JOIN submissions s ON s.id = an.submission_id
       JOIN assessments a ON a.id = s.assessment_id
       WHERE an.id = $1 AND a.teacher_id = $2`,
      [answerId, req.user.id]
    );
    if (!answer) return next(createError('This submission could not be found.', 'NOT_FOUND'));
    if (Number(finalMarks) > Number(answer.max_marks)) {
      return next(createError(`Final marks must be between 0 and ${answer.max_marks}.`, 'VALIDATION_ERROR'));
    }

    const review = await tx(async (db) => {
      const saved = await db.one(
        `INSERT INTO teacher_reviews (answer_id, reviewer_id, final_marks, feedback, comments, accepted_ai, reviewed_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (answer_id) DO UPDATE SET
           reviewer_id = EXCLUDED.reviewer_id,
           final_marks = EXCLUDED.final_marks,
           feedback = EXCLUDED.feedback,
           comments = EXCLUDED.comments,
           accepted_ai = EXCLUDED.accepted_ai,
           reviewed_at = NOW()
         RETURNING final_marks, feedback, comments, accepted_ai, reviewed_at`,
        [answerId, req.user.id, finalMarks, feedback, comments ?? '', Boolean(acceptedAI)]
      );

      // Promote the submission only once every answer has a teacher review.
      const progress = await db.one(
        `SELECT
           (SELECT COUNT(*) FROM answers WHERE submission_id = $1)::int AS total,
           (SELECT COUNT(*) FROM answers an2
              JOIN teacher_reviews tr ON tr.answer_id = an2.id
             WHERE an2.submission_id = $1)::int AS reviewed,
           (SELECT status FROM submissions WHERE id = $1) AS current_status`,
        [answer.submission_id]
      );

      const complete = Number(progress.reviewed) >= Number(progress.total);
      const nextStatus = complete ? 'Approved' : 'Needs Review';
      if (progress.current_status !== nextStatus) {
        await db.query(
          'UPDATE submissions SET status = $1::evaluation_status WHERE id = $2',
          [nextStatus, answer.submission_id]
        );
        await db.query(
          `INSERT INTO status_history (submission_id, old_status, new_status, changed_by, note)
           VALUES ($1, $2::evaluation_status, $3::evaluation_status, $4, $5)`,
          [
            answer.submission_id,
            progress.current_status,
            nextStatus,
            req.user.id,
            complete
              ? 'All answers reviewed — awaiting publication'
              : 'Partially reviewed by teacher',
          ]
        );
      }

      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ($1::activity_type, $2, $3, $4)`,
        [
          acceptedAI ? 'ai' : 'edit',
          acceptedAI ? 'AI suggestion accepted' : 'Teacher recorded evaluation',
          `${answer.assessment_title} · answer ${String(answerId).slice(0, 8)}`,
          req.user.id,
        ]
      );

      return saved;
    });

    res.json(
      createSuccess(
        {
          finalMarks: Number(review.final_marks),
          feedback: review.feedback ?? '',
          comments: review.comments ?? '',
          reviewedBy: req.user.name,
          reviewedAt: review.reviewed_at.toISOString(),
          acceptedAI: Boolean(review.accepted_ai),
        },
        'Result approved.'
      )
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/evaluations/:submissionId/re-evaluate — run the AI/ML service for
 * one answer and store the suggestion. The AI result is advisory only; the
 * teacher still has to approve it before anything is published.
 */
router.post('/:submissionId/re-evaluate', async (req, res, next) => {
  try {
    const owned = await one(
      `SELECT an.id
       FROM answers an
       JOIN submissions s ON s.id = an.submission_id
       JOIN assessments a ON a.id = s.assessment_id
       WHERE an.id = $1 AND a.teacher_id = $2`,
      [req.params.submissionId, req.user.id]
    );
    if (!owned) return next(createError('This submission could not be found.', 'NOT_FOUND'));

    const result = await runAiForAnswer(req.params.submissionId);
    res.json(createSuccess(result, 'AI suggestion generated.'));
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/evaluations/:submissionId/ocr-text — correct the OCR transcript of
 * a handwritten answer. The teacher-corrected text is stored on the answer and
 * used by the next AI evaluation; the AI suggestion itself is never rewritten
 * here, so the teacher must still review and approve the marks.
 */
router.patch('/:submissionId/ocr-text', validate(schemas.review.ocrText), async (req, res, next) => {
  try {
    const answerId = req.params.submissionId;
    const owned = await one(
      `SELECT an.id
       FROM answers an
       JOIN submissions s ON s.id = an.submission_id
       JOIN assessments a ON a.id = s.assessment_id
       WHERE an.id = $1 AND a.teacher_id = $2`,
      [answerId, req.user.id]
    );
    if (!owned) return next(createError('This submission could not be found.', 'NOT_FOUND'));

    await query('UPDATE answers SET ocr_text = $1, updated_at = NOW() WHERE id = $2', [
      req.body.ocrText || null,
      answerId,
    ]);
    res.json(createSuccess({ ocrText: req.body.ocrText }, 'OCR text updated.'));
  } catch (err) {
    next(err);
  }
});

/**
 * Rebuild one answer's OCR transcript from the scanned pages now mapped to its
 * question. Only an existing answer row is touched — a question with no pages
 * never gains a fabricated answer.
 */
async function rebuildAnswerFromPages(db, submissionId, questionId) {
  const existing = await db.one('SELECT id FROM answers WHERE submission_id = $1 AND question_id = $2', [
    submissionId,
    questionId,
  ]);
  if (!existing) return;
  const pages = await db.many(
    `SELECT ocr_text, ocr_confidence FROM bulk_pages
     WHERE submission_id = $1 AND question_id = $2 ORDER BY page_number`,
    [submissionId, questionId]
  );
  const text = pages.map((p) => p.ocr_text).filter(Boolean).join('\n\n').trim();
  const confs = pages.map((p) => Number(p.ocr_confidence)).filter(Number.isFinite);
  const confidence = confs.length ? confs.reduce((s, c) => s + c, 0) / confs.length : null;
  await db.query('UPDATE answers SET ocr_text = $1, ocr_confidence = $2, updated_at = NOW() WHERE id = $3', [
    text || null,
    confidence,
    existing.id,
  ]);
}

/**
 * POST /api/evaluations/:submissionId/remap-page — move one scanned page to a
 * different question of the same assessment. Question mapping is structural
 * data the teacher owns, so both affected answers' transcripts are rebuilt from
 * the pages now mapped to each question (no text is invented).
 */
router.post('/:submissionId/remap-page', validate(schemas.review.remapPage), async (req, res, next) => {
  try {
    const answerId = req.params.submissionId;
    const { pageId, questionId } = req.body;

    const answer = await one(
      `SELECT an.id, an.submission_id, s.assessment_id
       FROM answers an
       JOIN submissions s ON s.id = an.submission_id
       JOIN assessments a ON a.id = s.assessment_id
       WHERE an.id = $1 AND a.teacher_id = $2`,
      [answerId, req.user.id]
    );
    if (!answer) return next(createError('This submission could not be found.', 'NOT_FOUND'));

    const page = await one('SELECT id, question_id FROM bulk_pages WHERE id = $1 AND submission_id = $2', [
      pageId,
      answer.submission_id,
    ]);
    if (!page) return next(createError('That page does not belong to this answer sheet.', 'NOT_FOUND'));

    const question = await one('SELECT id FROM questions WHERE id = $1 AND assessment_id = $2', [
      questionId,
      answer.assessment_id,
    ]);
    if (!question) {
      return next(createError('That question does not belong to this assessment.', 'VALIDATION_ERROR'));
    }

    const previousQuestionId = page.question_id;

    await tx(async (db) => {
      await db.query(
        `UPDATE bulk_pages
         SET question_id = $1,
             status = CASE WHEN status = 'Needs Review' THEN 'Completed' ELSE status END,
             error = NULL,
             updated_at = NOW()
         WHERE id = $2`,
        [questionId, pageId]
      );
      await rebuildAnswerFromPages(db, answer.submission_id, questionId);
      if (previousQuestionId && previousQuestionId !== questionId) {
        await rebuildAnswerFromPages(db, answer.submission_id, previousQuestionId);
      }
    });

    res.json(createSuccess({ pageId, questionId }, 'Question mapping updated.'));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/evaluations/submission/:submissionId/run-ai — run the AI/ML service
 * for every answer in a submission. Returns a per-answer summary.
 */
router.post('/submission/:submissionId/run-ai', async (req, res, next) => {
  try {
    const owned = await one(
      `SELECT s.id
       FROM submissions s
       JOIN assessments a ON a.id = s.assessment_id
       WHERE s.id = $1 AND a.teacher_id = $2`,
      [req.params.submissionId, req.user.id]
    );
    if (!owned) return next(createError('This submission could not be found.', 'NOT_FOUND'));

    const results = await runAiForSubmission(req.params.submissionId);
    res.json(createSuccess(results, `AI evaluated ${results.length} answer(s).`));
  } catch (err) {
    next(err);
  }
});

/** GET /api/evaluations/ai/health — AI/ML service availability */
router.get('/ai/health', async (_req, res, next) => {
  try {
    res.json(createSuccess(await aiService.health()));
  } catch (err) {
    next(err);
  }
});

/** GET /api/evaluations — every answer across the teacher's assessments */
router.get('/', async (req, res, next) => {
  try {
    const { search, status, assessmentId, type, studentId } = req.query;
    res.json(
      createSuccess(
        await listTeacherAnswers(req.user.id, { search, status, assessmentId, type, studentId })
      )
    );
  } catch (err) {
    next(err);
  }
});

export default router;
