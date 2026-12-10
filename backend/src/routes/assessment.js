import { Router } from 'express';
import { many, one, query, tx } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { looseLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';
import {
  studentQuestionView,
  teacherQuestionView,
  insertQuestion,
  QUESTION_COLUMNS,
} from '../utils/questionView.js';

const router = Router();
router.use(authenticate, looseLimiter);

/** Map an assessments row (with counts) to the API shape used by the frontend. */
function assessmentView(row) {
  return {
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
  };
}

/** Columns + correlated counts shared by every assessment read. */
const ASSESSMENT_COLUMNS = `
  a.id, a.title, a.subject, a.description, a.duration_minutes,
  a.total_marks, a.status, a.due_date, a.updated_at, a.teacher_id,
  (SELECT COUNT(*) FROM questions q WHERE q.assessment_id = a.id) AS question_count,
  (SELECT COUNT(DISTINCT e.student_id) FROM assessment_enrollments e WHERE e.assessment_id = a.id) AS students,
  (SELECT COUNT(*) FROM submissions s WHERE s.assessment_id = a.id) AS submissions,
  (SELECT COUNT(DISTINCT s.id) FROM submissions s
    JOIN answers an ON an.submission_id = s.id
    JOIN teacher_reviews tr ON tr.answer_id = an.id
    WHERE s.assessment_id = a.id) AS evaluated`;

async function loadOwnedAssessment(assessmentId, teacherId) {
  return one(
    `SELECT ${ASSESSMENT_COLUMNS} FROM assessments a WHERE a.id = $1 AND a.teacher_id = $2`,
    [assessmentId, teacherId]
  );
}


/** GET /api/assessments — teacher list (paginated/filtered) */
router.get('/', requireRole('teacher'), async (req, res, next) => {
  try {
    const { search = '', subject = 'All', status = 'All', sort = 'updated' } = req.query;
    const q = `%${search.toLowerCase()}%`;

    const rows = await many(
      `SELECT ${ASSESSMENT_COLUMNS}
       FROM assessments a
       WHERE a.teacher_id = $1
         AND ($2 = 'All' OR a.subject = $2)
         AND ($3 = 'All' OR a.status::text = $3)
         AND ($4 = '%%' OR LOWER(a.title) LIKE $4 OR LOWER(a.subject) LIKE $4)`,
      [req.user.id, subject, status, q]
    );

    const mapped = rows.map(assessmentView);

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
      `SELECT ${ASSESSMENT_COLUMNS} FROM assessments a WHERE a.id = $1`,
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

    res.json(createSuccess(assessmentView(row)));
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
      `SELECT ${QUESTION_COLUMNS}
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

/* ---------- WRITE: ASSESSMENTS (teacher) ---------- */

/** Validate that per-question marks/rubrics are internally consistent. */
function validateQuestionMarks(questions, totalMarks) {
  const marksSum = questions.reduce((sum, q) => sum + Number(q.maxMarks), 0);
  if (questions.length && Math.abs(marksSum - Number(totalMarks)) > 0.001) {
    return `Question marks add up to ${marksSum}, but the assessment total is ${totalMarks}.`;
  }
  for (const q of questions) {
    if (!q.rubric?.length) continue;
    const rubricSum = q.rubric.reduce((sum, r) => sum + Number(r.marks), 0);
    if (Math.abs(rubricSum - Number(q.maxMarks)) > 0.001) {
      return `The rubric for one question totals ${rubricSum} but the question is worth ${q.maxMarks}.`;
    }
  }
  return null;
}

/** POST /api/assessments — create an assessment together with its questions */
router.post('/', requireRole('teacher'), validate(schemas.assessment.create), async (req, res, next) => {
  try {
    const {
      title, subject, description, durationMinutes, totalMarks,
      status = 'Active', startTime, dueDate, maxAttempts, questions = [],
    } = req.body;

    const marksError = validateQuestionMarks(questions, totalMarks);
    if (marksError) return next(createError(marksError, 'VALIDATION_ERROR'));

    const createOnce = () => tx(async (db) => {
      const assessment = await db.one(
        `INSERT INTO assessments
           (teacher_id, title, subject, description, duration_minutes, total_marks, status, start_time, due_date, max_attempts)
         VALUES ($1, $2, $3, $4, $5, $6, $7::assessment_status, $8, $9, $10)
         RETURNING id`,
        [
          req.user.id, title.trim(), subject.trim(), description ?? '',
          durationMinutes, totalMarks, status, startTime ?? null, dueDate ?? null, maxAttempts ?? 1,
        ]
      );

      for (let i = 0; i < questions.length; i += 1) {
        await insertQuestion(db, assessment.id, i + 1, questions[i]);
      }

      // Assignment policy: every student is assigned automatically so a new
      // assessment shows up immediately in the student portal. The teacher can
      // still remove individual students from the Students tab.
      const enrolled = await db.query(
        `INSERT INTO assessment_enrollments (assessment_id, student_id)
         SELECT $1, id FROM students
         ON CONFLICT (assessment_id, student_id) DO NOTHING`,
        [assessment.id]
      );

      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ('edit'::activity_type, $1, $2, $3)`,
        ['Assessment created', `${title.trim()} · ${subject.trim()}`, req.user.id]
      );

      return { id: assessment.id, enrolled: enrolled.rowCount ?? 0 };
    });

    // Enrolling every student races with a concurrent student deletion: the row
    // can vanish between the SELECT snapshot and the FK check on student_id,
    // which aborts the transaction with 23503. Re-running the already-rolled-back
    // transaction converges, because the deleted student is no longer selected.
    let created;
    for (let attempt = 0; ; attempt += 1) {
      try {
        created = await createOnce();
        break;
      } catch (err) {
        const fkRace = err.code === '23503'
          && err.constraint === 'assessment_enrollments_student_id_fkey';
        if (fkRace && attempt < 4) continue;
        throw err;
      }
    }

    const row = await loadOwnedAssessment(created.id, req.user.id);
    const message = created.enrolled > 0
      ? `Assessment created and assigned to ${created.enrolled} student(s).`
      : 'Assessment created. No students exist yet to assign.';
    res.status(201).json(createSuccess(assessmentView(row), message));
  } catch (err) {
    if (err.code === '23505') {
      return next(createError('Two questions cannot share the same number.', 'DUPLICATE'));
    }
    next(err);
  }
});

/** PUT /api/assessments/:id — edit assessment metadata (owner only) */
router.put('/:id', requireRole('teacher'), validate(schemas.assessment.update), async (req, res, next) => {
  try {
    const owned = await one(
      'SELECT id FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!owned) return next(createError('Assessment not found.', 'NOT_FOUND'));

    const b = req.body;
    await tx(async (db) => {
      await db.query(
        `UPDATE assessments SET
           title = COALESCE($1, title),
           subject = COALESCE($2, subject),
           description = COALESCE($3, description),
           duration_minutes = COALESCE($4, duration_minutes),
           total_marks = COALESCE($5, total_marks),
           start_time = COALESCE($6, start_time),
           due_date = COALESCE($7, due_date),
           max_attempts = COALESCE($8, max_attempts)
         WHERE id = $9 AND teacher_id = $10`,
        [
          b.title?.trim() ?? null, b.subject?.trim() ?? null, b.description ?? null,
          b.durationMinutes ?? null, b.totalMarks ?? null, b.startTime ?? null,
          b.dueDate ?? null, b.maxAttempts ?? null, owned.id, req.user.id,
        ]
      );
    });

    const row = await loadOwnedAssessment(owned.id, req.user.id);
    res.json(createSuccess(assessmentView(row), 'Assessment updated.'));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/assessments/:id/publish — release teacher-approved results.
 * Only submissions a teacher has explicitly approved are promoted to
 * 'Published'; anything unreviewed stays hidden from students.
 */
router.post('/:id/publish', requireRole('teacher'), async (req, res, next) => {
  try {
    const assessment = await one(
      'SELECT id, title, status FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!assessment) return next(createError('Assessment not found.', 'NOT_FOUND'));
    if (assessment.status === 'Draft') {
      return next(createError('Activate the assessment before publishing results.', 'CONFLICT'));
    }

    const released = await tx(async (db) => {
      const promoted = await db.many(
        `UPDATE submissions SET status = 'Published'::evaluation_status
         WHERE assessment_id = $1 AND status = 'Approved'
         RETURNING id`,
        [assessment.id]
      );

      for (const s of promoted) {
        await db.query(
          `INSERT INTO status_history (submission_id, old_status, new_status, changed_by, note)
           VALUES ($1, 'Approved'::evaluation_status, 'Published'::evaluation_status, $2, 'Results published by teacher')`,
          [s.id, req.user.id]
        );
        await db.query(
          `INSERT INTO notifications (user_id, audience, title, description, type, href)
           SELECT st.user_id, 'student'::user_role, 'Results published', $2, 'success'::notification_type, '/student/results'
           FROM submissions s JOIN students st ON st.id = s.student_id
           WHERE s.id = $1`,
          [s.id, `Your ${assessment.title} results are now available.`]
        );
      }

      await db.query(
        `UPDATE assessments SET status = 'Published'::assessment_status WHERE id = $1`,
        [assessment.id]
      );
      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ('publish'::activity_type, $1, $2, $3)`,
        ['Results published', `${assessment.title} · ${promoted.length} result(s) released`, req.user.id]
      );

      return promoted.length;
    });

    const row = await loadOwnedAssessment(assessment.id, req.user.id);
    res.json(createSuccess(assessmentView(row), `Results published. ${released} result(s) released.`));
  } catch (err) {
    next(err);
  }
});

/** POST /api/assessments/:id/archive — move an unpublished assessment to Completed */
router.post('/:id/archive', requireRole('teacher'), async (req, res, next) => {
  try {
    const assessment = await one(
      'SELECT id, status FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!assessment) return next(createError('Assessment not found.', 'NOT_FOUND'));
    if (assessment.status === 'Published') {
      return next(createError('Published assessments cannot be archived.', 'CONFLICT'));
    }

    await tx(async (db) => {
      await db.query(
        `UPDATE assessments SET status = 'Completed'::assessment_status WHERE id = $1`,
        [assessment.id]
      );
      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ('edit'::activity_type, $1, $2, $3)`,
        ['Assessment archived', 'Moved to completed', req.user.id]
      );
    });

    const row = await loadOwnedAssessment(assessment.id, req.user.id);
    res.json(createSuccess(assessmentView(row), 'Assessment archived.'));
  } catch (err) {
    next(err);
  }
});

/* ---------- ENROLLMENT (teacher) ---------- */

/** GET /api/assessments/:id/enrollments — students enrolled in this assessment */
router.get('/:id/enrollments', requireRole('teacher'), async (req, res, next) => {
  try {
    const owned = await one(
      'SELECT id FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!owned) return next(createError('Assessment not found.', 'NOT_FOUND'));

    const rows = await many(
      `SELECT st.id, u.name, st.roll_no, u.email, st.division, st.program,
              (EXISTS (
                 SELECT 1 FROM submissions s
                 WHERE s.assessment_id = e.assessment_id AND s.student_id = st.id
               )) AS submitted
       FROM assessment_enrollments e
       JOIN students st ON st.id = e.student_id
       JOIN users u ON u.id = st.user_id
       WHERE e.assessment_id = $1
       ORDER BY st.roll_no`,
      [owned.id]
    );

    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      name: r.name,
      rollNo: r.roll_no,
      email: r.email,
      division: r.division,
      program: r.program,
      submitted: Boolean(r.submitted),
    }))));
  } catch (err) {
    next(err);
  }
});

/** POST /api/assessments/:id/enroll — enroll one or more students */
router.post('/:id/enroll', requireRole('teacher'), validate(schemas.assessment.enroll), async (req, res, next) => {
  try {
    const owned = await one(
      'SELECT id FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!owned) return next(createError('Assessment not found.', 'NOT_FOUND'));

    const { studentIds } = req.body;
    const uniqueIds = [...new Set(studentIds)];
    const existing = await many('SELECT id FROM students WHERE id = ANY($1)', [uniqueIds]);
    if (existing.length !== uniqueIds.length) {
      return next(createError('One or more of the selected students do not exist.', 'VALIDATION_ERROR'));
    }

    const enrolled = await tx(async (db) => {
      let count = 0;
      for (const studentId of uniqueIds) {
        const result = await db.query(
          `INSERT INTO assessment_enrollments (assessment_id, student_id)
           VALUES ($1, $2)
           ON CONFLICT (assessment_id, student_id) DO NOTHING
           RETURNING id`,
          [owned.id, studentId]
        );
        count += result.rowCount;
      }
      return count;
    });

    res.status(201).json(createSuccess({ enrolled }, `${enrolled} student(s) enrolled.`));
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/assessments/:id/enroll/:studentId — remove a student from an assessment */
router.delete('/:id/enroll/:studentId', requireRole('teacher'), async (req, res, next) => {
  try {
    const owned = await one(
      'SELECT id FROM assessments WHERE id = $1 AND teacher_id = $2',
      [req.params.id, req.user.id]
    );
    if (!owned) return next(createError('Assessment not found.', 'NOT_FOUND'));

    await query(
      'DELETE FROM assessment_enrollments WHERE assessment_id = $1 AND student_id = $2',
      [owned.id, req.params.studentId]
    );
    res.json(createSuccess(null, 'Student removed from assessment.'));
  } catch (err) {
    next(err);
  }
});

export default router;
