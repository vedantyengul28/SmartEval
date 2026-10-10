import { Router } from 'express';
import { many, one } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, mediumLimiter);

/* ---------- TEACHER RESULTS LIST ---------- */

/** GET /api/results — teacher: all results, filterable */
router.get('/', requireRole('teacher'), async (req, res, next) => {
  try {
    const { assessmentId = 'All', search = '', status = 'All', range = 'all' } = req.query;
    const sinceDays = range === '7d' ? 7 : range === '30d' ? 30 : null;
    const since = sinceDays ? new Date(Date.now() - sinceDays * 86_400_000) : new Date(0);
    const q = `%${search.toLowerCase()}%`;

    const rows = await many(
      `SELECT
         s.id,
         st.id AS student_id,
         u.name AS student_name,
         st.roll_no,
         a.id AS assessment_id,
         a.title AS assessment_title,
         s.status,
         (SELECT COALESCE(SUM(tr.final_marks), SUM(ae.suggested_marks), 0)
          FROM answers an
          LEFT JOIN teacher_reviews tr ON tr.answer_id = an.id
          LEFT JOIN ai_evaluations ae ON ae.answer_id = an.id
          WHERE an.submission_id = s.id) AS marks,
         a.total_marks AS max_marks,
         (SELECT u2.name FROM teacher_reviews tr2
          JOIN answers an2 ON an2.id = tr2.answer_id
          JOIN users u2 ON u2.id = tr2.reviewer_id
          WHERE an2.submission_id = s.id
          LIMIT 1) AS reviewed_by,
         COALESCE(
           (SELECT MAX(tr.reviewed_at) FROM answers an3
            JOIN teacher_reviews tr ON tr.answer_id = an3.id
            WHERE an3.submission_id = s.id),
           s.submitted_at
         ) AS date
       FROM submissions s
       JOIN students st ON st.id = s.student_id
       JOIN users u ON u.id = st.user_id
       JOIN assessments a ON a.id = s.assessment_id
       WHERE a.teacher_id = $1
         AND (assessmentId = 'All' OR a.id::text = $2 OR $2 = 'All')
         AND (status = 'All' OR s.status::text = $3 OR $3 = 'All')
         AND COALESCE(
           (SELECT MAX(tr.reviewed_at) FROM answers an4
            JOIN teacher_reviews tr ON tr.answer_id = an4.id
            WHERE an4.submission_id = s.id),
           s.submitted_at
         ) >= $4
         AND ($5 = '%%' OR LOWER(u.name) LIKE $5 OR LOWER(st.roll_no) LIKE $5)
       ORDER BY date DESC`,
      [req.user.id, assessmentId, status, since, q]
    );

    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      studentId: r.student_id,
      studentName: r.student_name,
      rollNo: r.roll_no,
      assessmentId: r.assessment_id,
      assessmentTitle: r.assessment_title,
      marks: Number(r.marks ?? 0),
      maxMarks: Number(r.max_marks ?? 0),
      status: r.status,
      reviewedBy: r.reviewed_by ?? null,
      date: r.date.toISOString(),
    }))));
  } catch (err) {
    next(err);
  }
});

/* ---------- STUDENT RESULTS ---------- */

/** GET /api/students/me/results — list published results for current student */
router.get('/me/results', requireRole('student'), loadStudent, async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT
         a.id AS assessment_id,
         a.title AS assessment_title,
         a.subject,
         s.status,
         COALESCE(
           (SELECT MAX(tr.reviewed_at) FROM answers an
            JOIN teacher_reviews tr ON tr.answer_id = an.id
            WHERE an.submission_id = s.id),
           s.submitted_at
         ) AS approved_at,
         (SELECT u.name FROM teacher_reviews tr2
          JOIN answers an2 ON an2.id = tr2.answer_id
          JOIN users u ON u.id = tr2.reviewer_id
          WHERE an2.submission_id = s.id LIMIT 1) AS approved_by,
         (SELECT COALESCE(SUM(tr.final_marks), 0)
          FROM answers an3
          JOIN teacher_reviews tr ON tr.answer_id = an3.id
          WHERE an3.submission_id = s.id) AS score,
         a.total_marks AS max_marks,
         (SELECT AVG(final) FROM (
            SELECT COALESCE(SUM(tr3.final_marks), 0) AS final
            FROM submissions s2
            JOIN answers an4 ON an4.submission_id = s2.id
            LEFT JOIN teacher_reviews tr3 ON tr3.answer_id = an4.id
            WHERE s2.assessment_id = a.id
              AND s2.status IN ('Approved','Published')
            GROUP BY s2.id
         ) _avg) AS class_average
       FROM submissions s
       JOIN assessments a ON a.id = s.assessment_id
       WHERE s.student_id = $1
         AND s.status IN ('Approved','Published')
       ORDER BY approved_at DESC`,
      [req.student.id]
    );

    res.json(createSuccess(rows.map((r) => ({
      assessmentId: r.assessment_id,
      assessmentTitle: r.assessment_title,
      subject: r.subject,
      score: Number(r.score ?? 0),
      maxMarks: Number(r.max_marks ?? 0),
      status: r.status,
      approvedBy: r.approved_by ?? 'Teacher',
      approvedAt: r.approved_at.toISOString(),
      classAverage: Number(r.class_average ?? 0),
      questions: [],
    }))));
  } catch (err) {
    next(err);
  }
});

/** GET /api/students/me/results/:assessmentId — detailed published result */
router.get('/me/results/:assessmentId', requireRole('student'), loadStudent, async (req, res, next) => {
  try {
    const { assessmentId } = req.params;

    const header = await one(
      `SELECT
         a.id AS assessment_id,
         a.title AS assessment_title,
         a.subject,
         s.status,
         (SELECT MAX(tr.reviewed_at) FROM answers an
          JOIN teacher_reviews tr ON tr.answer_id = an.id
          WHERE an.submission_id = s.id) AS approved_at,
         (SELECT u.name FROM teacher_reviews tr2
          JOIN answers an2 ON an2.id = tr2.answer_id
          JOIN users u ON u.id = tr2.reviewer_id
          WHERE an2.submission_id = s.id LIMIT 1) AS approved_by,
         (SELECT COALESCE(SUM(tr.final_marks), 0)
          FROM answers an3
          JOIN teacher_reviews tr ON tr.answer_id = an3.id
          WHERE an3.submission_id = s.id) AS score,
         a.total_marks AS max_marks,
         (SELECT AVG(final) FROM (
            SELECT COALESCE(SUM(tr3.final_marks), 0) AS final
            FROM submissions s2
            JOIN answers an4 ON an4.submission_id = s2.id
            LEFT JOIN teacher_reviews tr3 ON tr3.answer_id = an4.id
            WHERE s2.assessment_id = a.id
              AND s2.status IN ('Approved','Published')
            GROUP BY s2.id
         ) _avg) AS class_average,
         s.id AS submission_id
       FROM submissions s
       JOIN assessments a ON a.id = s.assessment_id
       WHERE s.assessment_id = $1
         AND s.student_id = $2
         AND s.status IN ('Approved','Published')
       ORDER BY s.attempt_number DESC
       LIMIT 1`,
      [assessmentId, req.student.id]
    );
    if (!header) return next(createError('This result has not been published yet.', 'NOT_FOUND'));

    const qRows = await many(
      `SELECT
         q.number AS question_number,
         q.text AS question_text,
         q.type AS question_type,
         q.max_marks,
         ae.suggested_marks AS ai_suggested,
         tr.final_marks AS teacher_final,
         COALESCE(tr.feedback, ae.feedback, '') AS feedback,
         tr.comments AS teacher_comment,
         ae.matched_concepts,
         ae.missing_concepts
       FROM answers an
       JOIN questions q ON q.id = an.question_id
       LEFT JOIN ai_evaluations ae ON ae.answer_id = an.id
       LEFT JOIN teacher_reviews tr ON tr.answer_id = an.id
       WHERE an.submission_id = $1
       ORDER BY q.number`,
      [header.submission_id]
    );

    res.json(createSuccess({
      assessmentId: header.assessment_id,
      assessmentTitle: header.assessment_title,
      subject: header.subject,
      score: Number(header.score ?? 0),
      maxMarks: Number(header.max_marks ?? 0),
      status: header.status,
      approvedBy: header.approved_by ?? 'Teacher',
      approvedAt: header.approved_at.toISOString(),
      classAverage: Number(header.class_average ?? 0),
      questions: qRows.map((q) => ({
        questionNumber: Number(q.question_number),
        questionText: q.question_text,
        questionType: q.question_type,
        maxMarks: Number(q.max_marks),
        aiSuggested: Number(q.ai_suggested ?? 0),
        teacherFinal: Number(q.teacher_final ?? q.ai_suggested ?? 0),
        feedback: q.feedback ?? '',
        teacherComment: q.teacher_comment ?? undefined,
        matchedConcepts: q.matched_concepts ?? [],
        missingConcepts: q.missing_concepts ?? [],
      })),
    }));
  } catch (err) {
    next(err);
  }
});

export default router;
