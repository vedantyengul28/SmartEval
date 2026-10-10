import { Router } from 'express';
import { many, one } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { looseLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, looseLimiter);

/** Strip teacher-only fields before returning questions to students */
function studentQuestionView(q) {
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

function teacherQuestionView(q) {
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

/** GET /api/assessments — teacher list (paginated/filtered) */
router.get('/', requireRole('teacher'), async (req, res, next) => {
  try {
    const { search = '', subject = 'All', status = 'All', sort = 'updated' } = req.query;
    const q = `%${search.toLowerCase()}%`;

    const rows = await many(
      `SELECT
         a.id, a.title, a.subject, a.description, a.duration_minutes,
         a.total_marks, a.status, a.due_date, a.updated_at,
         (SELECT COUNT(*) FROM questions q WHERE q.assessment_id = a.id) AS question_count,
         (SELECT COUNT(DISTINCT e.student_id) FROM assessment_enrollments e WHERE e.assessment_id = a.id) AS students,
         (SELECT COUNT(*) FROM submissions s WHERE s.assessment_id = a.id) AS submissions,
         (SELECT COUNT(DISTINCT s.id) FROM submissions s
           JOIN answers an ON an.submission_id = s.id
           JOIN teacher_reviews tr ON tr.answer_id = an.id
           WHERE s.assessment_id = a.id) AS evaluated
       FROM assessments a
       WHERE a.teacher_id = $1
         AND (subject = 'All' OR a.subject = $2)
         AND (status = 'All' OR a.status::text = $3)
         AND ($4 = '%%' OR LOWER(a.title) LIKE $4 OR LOWER(a.subject) LIKE $4)`,
      [req.user.id, subject, status, q]
    );

    const mapped = rows.map((r) => ({
      id: r.id,
      title: r.title,
      subject: r.subject,
      description: r.description,
      durationMinutes: Number(r.duration_minutes),
      totalMarks: Number(r.total_marks),
      questionCount: Number(r.question_count),
      students: Number(r.students),
      submissions: Number(r.submissions),
      evaluated: Number(r.evaluated),
      status: r.status,
      updatedAt: r.updated_at.toISOString(),
      dueDate: r.due_date?.toISOString() ?? new Date().toISOString(),
    }));

    const progressOf = (a) => a.submissions === 0 ? 0 : a.evaluated / a.submissions;
    if (sort === 'name') mapped.sort((x, y) => x.title.localeCompare(y.title));
    else if (sort === 'progress') mapped.sort((x, y) => progressOf(y) - progressOf(x));
    else mapped.sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));

    res.json(createSuccess(mapped));
  } catch (err) {
    next(err);
  }
});

/** GET /api/assessments/:id — single assessment detail */
router.get('/:id', async (req, res, next) => {
  try {
    const row = await one(
      `SELECT
         a.id, a.title, a.subject, a.description, a.duration_minutes,
         a.total_marks, a.status, a.due_date, a.updated_at, a.teacher_id,
         (SELECT COUNT(*) FROM questions q WHERE q.assessment_id = a.id) AS question_count,
         (SELECT COUNT(DISTINCT e.student_id) FROM assessment_enrollments e WHERE e.assessment_id = a.id) AS students,
         (SELECT COUNT(*) FROM submissions s WHERE s.assessment_id = a.id) AS submissions,
         (SELECT COUNT(DISTINCT s.id) FROM submissions s
           JOIN answers an ON an.submission_id = s.id
           JOIN teacher_reviews tr ON tr.answer_id = an.id
           WHERE s.assessment_id = a.id) AS evaluated
       FROM assessments a WHERE a.id = $1`,
      [req.params.id]
    );
    if (!row) return next(createError('Assessment not found.', 'NOT_FOUND'));

    if (req.user.role === 'student') {
      const enrolled = await one(
        'SELECT 1 FROM assessment_enrollments WHERE assessment_id = $1 AND student_id = (SELECT id FROM students WHERE user_id = $2)',
        [row.id, req.user.id]
      );
      if (!enrolled) return next(createError('This assessment is not assigned to you.', 'FORBIDDEN'));
    } else if (row.teacher_id !== req.user.id) {
      return next(createError('This assessment does not belong to you.', 'FORBIDDEN'));
    }

    res.json(createSuccess({
      id: row.id,
      title: row.title,
      subject: row.subject,
      description: row.description,
      durationMinutes: Number(row.duration_minutes),
      totalMarks: Number(row.total_marks),
      questionCount: Number(row.question_count),
      students: Number(row.students),
      submissions: Number(row.submissions),
      evaluated: Number(row.evaluated),
      status: row.status,
      updatedAt: row.updated_at.toISOString(),
      dueDate: row.due_date?.toISOString() ?? new Date().toISOString(),
    }));
  } catch (err) {
    next(err);
  }
});

/** GET /api/assessments/:id/questions — questions for an assessment */
router.get('/:id/questions', async (req, res, next) => {
  try {
    const assessment = await one('SELECT id, teacher_id, status FROM assessments WHERE id = $1', [req.params.id]);
    if (!assessment) return next(createError('Assessment not found.', 'NOT_FOUND'));

    if (req.user.role === 'student') {
      const stu = await one('SELECT id FROM students WHERE user_id = $1', [req.user.id]);
      const enrolled = await one(
        'SELECT 1 FROM assessment_enrollments WHERE assessment_id = $1 AND student_id = $2',
        [assessment.id, stu.id]
      );
      if (!enrolled) return next(createError('This assessment is not assigned to you.', 'FORBIDDEN'));
      if (!['Active','Completed','Processing','Published'].includes(assessment.status) && !enrolled) {
        return next(createError('Assessment not available yet.', 'FORBIDDEN'));
      }
    } else if (assessment.teacher_id !== req.user.id) {
      return next(createError('This assessment does not belong to you.', 'FORBIDDEN'));
    }

    const rows = await many(
      `SELECT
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
         ) AS test_cases
       FROM questions q
       WHERE q.assessment_id = $1
       ORDER BY q.number`,
      [assessment.id]
    );

    const isStudent = req.user.role === 'student';
    const mapper = isStudent ? studentQuestionView : teacherQuestionView;
    res.json(createSuccess(rows.map(mapper)));
  } catch (err) {
    next(err);
  }
});

/** GET /api/subjects — unique subjects (for filters) */
router.get('/subjects/list', async (_req, res, next) => {
  try {
    const rows = await many('SELECT DISTINCT subject FROM assessments WHERE subject IS NOT NULL ORDER BY subject');
    res.json(createSuccess(rows.map((r) => r.subject)));
  } catch (err) {
    next(err);
  }
});

export default router;
