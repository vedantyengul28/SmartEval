import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { many, one, tx } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess, initialsOf } from '../utils/response.js';

const router = Router();

/** All student routes require authenticated STUDENT role + load student profile */
router.use(authenticate, requireRole('student'), loadStudent);

const safeUser = (u, stu) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  initials: initialsOf(u.name),
  rollNo: stu?.roll_no,
  program: stu?.program,
  division: stu?.division,
});

/** GET /api/students/me — current student profile */
router.get('/me', mediumLimiter, async (req, res, next) => {
  try {
    res.json(createSuccess(safeUser(req.user, req.student)));
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/students/me — update profile */
router.patch('/me', mediumLimiter, validate(schemas.student.updateProfile), async (req, res, next) => {
  try {
    const { name, email, program, division } = req.body;
    let normalizedEmail = undefined;
    if (email !== undefined) {
      normalizedEmail = email.trim().toLowerCase();
      const dup = await one('SELECT id FROM users WHERE email = $1 AND id <> $2', [normalizedEmail, req.user.id]);
      if (dup) return next(createError('An account with this email already exists.', 'DUPLICATE'));
    }

    await tx(async (db) => {
      if (name || email) {
        await db.query(
          `UPDATE users SET
             name = COALESCE($1, name),
             email = COALESCE($2, email)
           WHERE id = $3`,
          [name?.trim() ?? null, normalizedEmail ?? null, req.user.id]
        );
      }
      if ((program ?? division) && req.student) {
        await db.query(
          `UPDATE students SET
             program = COALESCE($1, program),
             division = COALESCE($2, division)
           WHERE id = $3`,
          [program?.trim() ?? null, division?.trim() ?? null, req.student.id]
        );
      }
    });

    const updatedUser = await one(
      'SELECT id, name, email, role, title, department FROM users WHERE id = $1',
      [req.user.id]
    );
    const updatedStu = req.student
      ? await one('SELECT roll_no, program, division FROM students WHERE id = $1', [req.student.id])
      : null;

    res.json(createSuccess(safeUser(updatedUser, updatedStu), 'Profile updated.'));
  } catch (err) {
    if (err.code === '23505') return next(createError('Email already in use.', 'DUPLICATE'));
    next(err);
  }
});

/** PATCH /api/students/me/password */
router.patch('/me/password', validate(schemas.student.changePassword), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const record = await one('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const ok = await bcrypt.compare(currentPassword, record.password_hash);
    if (!ok) return next(createError('Current password is incorrect.', 'VALIDATION_ERROR'));
    if (currentPassword === newPassword) {
      return next(createError('New password must differ from the current one.', 'VALIDATION_ERROR'));
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await tx(async (db) => {
      await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
      await db.query(
        `INSERT INTO notifications (user_id, audience, title, description, type)
         VALUES ($1, 'student'::user_role, 'Password changed', 'Your SmartEval password was updated successfully.', 'info'::notification_type)`,
        [req.user.id]
      );
    });
    res.json(createSuccess(null, 'Password updated.'));
  } catch (err) {
    next(err);
  }
});

/** Status helpers for student-facing assessments */
function deriveStudentStatus(row) {
  if (row.result_published) return 'Result Published';
  if (row.submitted) {
    switch (row.latest_status) {
      case 'Approved':
      case 'Published':
        return 'Result Published';
      case 'Submitted':
      case 'Processing':
        return 'Evaluating';
      case 'AI Evaluated':
      case 'Needs Review':
        return 'Evaluating';
      case 'Failed':
        return 'Evaluating';
      default:
        return 'Evaluating';
    }
  }
  if (row.assessment_status === 'Active') {
    if (row.due_date && new Date(row.due_date) < new Date()) return 'In Progress';
    if (row.start_time && new Date(row.start_time) > new Date()) return 'Upcoming';
    return 'In Progress';
  }
  if (row.assessment_status === 'Published' || row.assessment_status === 'Completed') return 'In Progress';
  return 'Upcoming';
}

async function getStudentAssessmentsRaw(studentId) {
  return many(
    `SELECT
       a.id AS assessment_id,
       a.title,
       a.subject,
       a.description,
       a.total_marks,
       a.status AS assessment_status,
       a.due_date,
       a.start_time,
       (SELECT COUNT(*) FROM questions q WHERE q.assessment_id = a.id) AS total_questions,
       (
         SELECT COUNT(DISTINCT ad.question_id)
         FROM answer_drafts ad
         WHERE ad.assessment_id = a.id
           AND ad.student_id = $1
           AND (ad.answer_text IS NOT NULL OR ad.code IS NOT NULL OR ad.file_name IS NOT NULL)
       ) + (
         SELECT COUNT(DISTINCT an.question_id)
         FROM submissions s
         JOIN answers an ON an.submission_id = s.id
         WHERE s.assessment_id = a.id AND s.student_id = $1
       ) AS answered,
       (EXISTS (SELECT 1 FROM submissions s
                WHERE s.assessment_id = a.id AND s.student_id = $1)) AS submitted,
       (SELECT MAX(s.submitted_at) FROM submissions s
        WHERE s.assessment_id = a.id AND s.student_id = $1) AS submitted_at,
       (SELECT s.status FROM submissions s
        WHERE s.assessment_id = a.id AND s.student_id = $1
        ORDER BY s.attempt_number DESC LIMIT 1) AS latest_status,
       (SELECT SUM(tr.final_marks)
        FROM submissions s
        JOIN answers an ON an.submission_id = s.id
        JOIN teacher_reviews tr ON tr.answer_id = an.id
        WHERE s.assessment_id = a.id AND s.student_id = $1
          AND s.status IN ('Approved','Published')) AS final_score,
       (EXISTS (SELECT 1 FROM submissions s
                WHERE s.assessment_id = a.id AND s.student_id = $1
                  AND s.status = 'Published')) AS result_published
     FROM assessments a
     JOIN assessment_enrollments e ON e.assessment_id = a.id
     WHERE e.student_id = $1
       AND a.status IN ('Active','Completed','Processing','Published')
     ORDER BY COALESCE(a.due_date, a.created_at) DESC`,
    [studentId]
  );
}

function toStudentAssessment(row) {
  return {
    assessmentId: row.assessment_id,
    title: row.title,
    subject: row.subject,
    description: row.description,
    dueDate: row.due_date?.toISOString() ?? null,
    startTime: row.start_time?.toISOString() ?? null,
    status: deriveStudentStatus(row),
    answered: Number(row.answered ?? 0),
    totalQuestions: Number(row.total_questions ?? 0),
    maxMarks: Number(row.total_marks ?? 0),
    submittedAt: row.submitted_at?.toISOString() ?? undefined,
    score: row.final_score !== null ? Number(row.final_score) : undefined,
  };
}

/** GET /api/students/me/assessments — list all assessments visible to this student */
router.get('/me/assessments', async (req, res, next) => {
  try {
    const rows = await getStudentAssessmentsRaw(req.student.id);
    res.json(createSuccess(rows.map(toStudentAssessment)));
  } catch (err) {
    next(err);
  }
});

/** GET /api/students/me/assessments/:assessmentId — specific assessment with access check */
router.get('/me/assessments/:assessmentId', async (req, res, next) => {
  try {
    const rows = await getStudentAssessmentsRaw(req.student.id);
    const found = rows.find((r) => r.assessment_id === req.params.assessmentId);
    if (!found) return next(createError('This assessment is not assigned to you.', 'NOT_FOUND'));
    res.json(createSuccess(toStudentAssessment(found)));
  } catch (err) {
    next(err);
  }
});

/** GET /api/student/dashboard — aggregated summary stats for dashboard header */
router.get('/me/dashboard', async (req, res, next) => {
  try {
    const rows = await getStudentAssessmentsRaw(req.student.id);
    const assessments = rows.map(toStudentAssessment);
    const stats = {
      profile: safeUser(req.user, req.student),
      counts: {
        open: assessments.filter((a) => a.status === 'In Progress' || a.status === 'Upcoming').length,
        evaluating: assessments.filter((a) => a.status === 'Evaluating' || a.status === 'Submitted').length,
        results: assessments.filter((a) => a.status === 'Result Published').length,
        total: assessments.length,
      },
    };
    res.json(createSuccess(stats));
  } catch (err) {
    next(err);
  }
});

/** GET /api/students/me/submissions — per-answer submission list */
router.get('/me/submissions', async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT
         s.id,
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
         s.status,
         an.answer_text,
         an.code,
         an.language,
         an.ocr_text,
         an.ocr_confidence,
         (SELECT ARRAY(SELECT f.stored_path FROM uploaded_files f WHERE f.answer_id = an.id)) AS scan_pages,
         (SELECT ae.suggested_marks FROM ai_evaluations ae WHERE ae.answer_id = an.id) AS ai_score,
         (SELECT tr.final_marks FROM teacher_reviews tr WHERE tr.answer_id = an.id) AS final_score,
         (SELECT ae.confidence FROM ai_evaluations ae WHERE ae.answer_id = an.id) AS confidence
       FROM submissions s
       JOIN answers an ON an.submission_id = s.id
       JOIN assessments a ON a.id = s.assessment_id
       JOIN questions q ON q.id = an.question_id
       JOIN users u ON u.id = req.user.id
       JOIN students st ON st.id = s.student_id
       WHERE s.student_id = $1
       ORDER BY s.submitted_at DESC`,
      [req.student.id]
    );

    const out = rows.map((r) => ({
      id: r.id,
      assessmentId: r.assessment_id,
      assessmentTitle: r.assessment_title,
      subject: r.subject,
      questionId: r.question_id,
      questionNumber: Number(r.question_number),
      questionText: r.question_text,
      questionType: r.question_type,
      studentId: r.student_id,
      studentName: r.student_name,
      rollNo: r.roll_no,
      submittedAt: r.submitted_at.toISOString(),
      status: r.status,
      maxMarks: Number(r.max_marks),
      answerText: r.answer_text ?? undefined,
      code: r.code ?? undefined,
      language: r.language ?? undefined,
      ocrText: r.ocr_text ?? undefined,
      ocrConfidence: r.ocr_confidence !== null ? Number(r.ocr_confidence) : undefined,
      scanPages: r.scan_pages?.length ? r.scan_pages : undefined,
      aiScore: r.ai_score !== null && r.status !== 'Result Published' && r.status !== 'Published' && r.status !== 'Approved'
        ? undefined
        : (r.ai_score !== null ? Number(r.ai_score) : undefined),
      finalScore: r.final_score !== null ? Number(r.final_score) : undefined,
      confidence: r.confidence !== null ? Number(r.confidence) : undefined,
    }));

    res.json(createSuccess(out));
  } catch (err) {
    next(err);
  }
});

export default router;
