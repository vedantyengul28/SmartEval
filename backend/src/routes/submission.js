import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { many, one, tx } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';
import { listTeacherAnswers, loadEvaluationDetail } from '../utils/evaluationView.js';
import { runOcrForAnswer } from '../services/aiRunner.js';

const router = Router();

const UPLOAD_DIR = path.resolve(env.UPLOAD.dir);
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
]);
const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/**
 * A scanned sheet is uploaded before the student submits, but
 * `uploaded_files.answer_id` is NOT NULL and the answer row does not exist yet.
 * So the file is staged on disk under a name derived from the student and the
 * original file name; submission re-derives the same name to attach the file
 * to the freshly created answer.
 */
function stagedFileName(studentId, originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  const key = crypto.createHash('sha1').update(`${studentId}:${originalName}`).digest('hex').slice(0, 24);
  return `${key}${ext}`;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const studentId = req.student?.id ?? req.user?.id ?? 'anon';
    cb(null, stagedFileName(studentId, file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.UPLOAD.maxSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME.has(file.mimetype) || !ALLOWED_EXT.has(ext)) {
      return cb(createError('Unsupported file type. Upload PDF, PNG or JPG.', 'VALIDATION_ERROR'));
    }
    cb(null, true);
  },
});

router.use(authenticate, mediumLimiter);

/* ---------- TEACHER SUBMISSION EXPLORER ---------- */

/** GET /api/submissions — every answer submitted to this teacher's assessments */
router.get('/', requireRole('teacher'), async (req, res, next) => {
  try {
    const { search, status, assessmentId, type, studentId } = req.query;
    const rows = await listTeacherAnswers(req.user.id, { search, status, assessmentId, type, studentId });
    res.json(createSuccess(rows));
  } catch (err) {
    next(err);
  }
});

/** GET /api/submissions/:id — evaluation workspace payload for one answer */
router.get('/:id', requireRole('teacher'), async (req, res, next) => {
  try {
    const detail = await loadEvaluationDetail(req.params.id, req.user.id);
    if (!detail) return next(createError('This submission could not be found.', 'NOT_FOUND'));
    res.json(createSuccess(detail));
  } catch (err) {
    next(err);
  }
});

/* ---------- DRAFT ---------- */

/** GET /api/assessments/:assessmentId/draft — load saved draft answers */
router.get('/:assessmentId/draft', requireRole('student'), loadStudent, async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const rows = await many(
      `SELECT question_id, answer_text, code, language, file_name, saved_at
       FROM answer_drafts
       WHERE assessment_id = $1 AND student_id = $2`,
      [assessmentId, req.student.id]
    );
    const answers = {};
    rows.forEach((r) => {
      answers[r.question_id] = {
        text: r.answer_text ?? undefined,
        code: r.code ?? undefined,
        language: r.language ?? undefined,
        fileName: r.file_name ?? undefined,
      };
    });
    res.json(createSuccess(answers));
  } catch (err) {
    next(err);
  }
});

/** PUT /api/assessments/:assessmentId/draft — save draft answers */
router.put('/:assessmentId/draft', requireRole('student'), loadStudent, validate(schemas.submission.saveDraft), async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const { answers } = req.body;
    const enrolled = await one(
      'SELECT 1 FROM assessment_enrollments WHERE assessment_id = $1 AND student_id = $2',
      [assessmentId, req.student.id]
    );
    if (!enrolled) return next(createError('This assessment is not assigned to you.', 'FORBIDDEN'));

    await tx(async (db) => {
      for (const [questionId, value] of Object.entries(answers)) {
        if (!value) continue;
        await db.query(
          `INSERT INTO answer_drafts (assessment_id, student_id, question_id, answer_text, code, language, file_name, saved_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (assessment_id, student_id, question_id) DO UPDATE SET
             answer_text = EXCLUDED.answer_text,
             code = EXCLUDED.code,
             language = EXCLUDED.language,
             file_name = EXCLUDED.file_name,
             saved_at = NOW()`,
          [
            assessmentId,
            req.student.id,
            questionId,
            value.text ?? null,
            value.code ?? null,
            value.language ?? null,
            value.fileName ?? null,
          ]
        );
      }
    });

    res.json(createSuccess({ savedAt: new Date().toISOString() }, 'Draft saved.'));
  } catch (err) {
    next(err);
  }
});

/* ---------- SUBMIT ---------- */

/** POST /api/assessments/:assessmentId/submit — final submission */
router.post('/:assessmentId/submit', requireRole('student'), loadStudent, validate(schemas.submission.submitAnswers), async (req, res, next) => {
  try {
    const { assessmentId } = req.params;
    const { answers } = req.body;

    const assessment = await one(
      'SELECT id, status, due_date, start_time, max_attempts, total_marks FROM assessments WHERE id = $1',
      [assessmentId]
    );
    if (!assessment) return next(createError('Assessment not found.', 'NOT_FOUND'));
    if (!['Active', 'Processing', 'Completed', 'Published'].includes(assessment.status)) {
      return next(createError('Assessment is not open for submission.', 'CONFLICT'));
    }
    if (assessment.due_date && new Date(assessment.due_date) < new Date()) {
      return next(createError('The deadline for this assessment has passed.', 'CONFLICT'));
    }

    const enrolled = await one(
      'SELECT 1 FROM assessment_enrollments WHERE assessment_id = $1 AND student_id = $2',
      [assessmentId, req.student.id]
    );
    if (!enrolled) return next(createError('This assessment is not assigned to you.', 'FORBIDDEN'));

    const questionIds = Object.keys(answers);
    if (questionIds.length === 0) {
      return next(createError('No answers were submitted.', 'VALIDATION_ERROR'));
    }

    const questions = await many(
      'SELECT id, number, type, max_marks FROM questions WHERE assessment_id = $1 AND id = ANY($2)',
      [assessmentId, questionIds]
    );
    if (questions.length !== questionIds.length) {
      return next(createError('One or more questions do not belong to this assessment.', 'VALIDATION_ERROR'));
    }

    const maxAttempts = Number(assessment.max_attempts ?? 1);
    const attempts = await one(
      'SELECT COUNT(*) AS n FROM submissions WHERE assessment_id = $1 AND student_id = $2',
      [assessmentId, req.student.id]
    );
    if (Number(attempts.n) >= maxAttempts) {
      return next(createError(`Maximum ${maxAttempts} attempts reached for this assessment.`, 'CONFLICT'));
    }
    const nextAttempt = Number(attempts.n) + 1;

    const result = await tx(async (db) => {
      const submission = await db.one(
        `INSERT INTO submissions (assessment_id, student_id, attempt_number, status, submitted_at)
         VALUES ($1, $2, $3, 'Submitted'::evaluation_status, NOW())
         RETURNING id, submitted_at`,
        [assessmentId, req.student.id, nextAttempt]
      );

      for (const q of questions) {
        const a = answers[q.id];
        if (!a) continue;
        const answer = await db.one(
          `INSERT INTO answers (submission_id, question_id, answer_text, code, language)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [
            submission.id,
            q.id,
            a.text ?? null,
            a.code ?? null,
            a.language ?? null,
          ]
        );

        if (a.fileName) {
          const storedName = stagedFileName(req.student.id, a.fileName);
          const ext = path.extname(storedName);
          const stagedPath = path.join(UPLOAD_DIR, storedName);
          const stat = ALLOWED_EXT.has(ext)
            ? await fs.promises.stat(stagedPath).catch(() => null)
            : null;
          if (stat) {
            await db.query(
              `INSERT INTO uploaded_files (answer_id, original_name, stored_name, stored_path, mime_type, size_bytes)
               VALUES ($1, $2, $3, $4, $5, $6)`,
              [
                answer.id,
                a.fileName,
                storedName,
                stagedPath,
                MIME_BY_EXT[ext] ?? 'application/octet-stream',
                stat.size,
              ]
            );
          }
        }
      }

      await db.query(
        `INSERT INTO status_history (submission_id, old_status, new_status, changed_by, note)
         VALUES ($1, NULL, 'Submitted'::evaluation_status, $2, 'Student submission')`,
        [submission.id, req.user.id]
      );

      await db.query(
        `INSERT INTO notifications (user_id, audience, title, description, type, href)
         VALUES ($1, 'student'::user_role, 'Submission received', $2, 'info'::notification_type, '/student/submissions')`,
        [
          req.user.id,
          `Your answers for assessment ID ${assessmentId.slice(0, 8)} are being evaluated.`,
        ]
      );

      return submission;
    });

    // Best-effort OCR for any scanned sheets (never blocks or fails the submit).
    if (process.env.AI_AUTO_OCR !== 'false') {
      many(
        `SELECT an.id, f.stored_path, f.original_name
         FROM answers an
         JOIN uploaded_files f ON f.answer_id = an.id
         WHERE an.submission_id = $1`,
        [result.id]
      )
        .then((files) =>
          Promise.all(
            files.map((f) =>
              runOcrForAnswer(f.id, f.stored_path, f.original_name).catch(() => { })
            )
          )
        )
        .catch(() => { });
    }

    res.status(201).json(createSuccess({ submittedAt: result.submitted_at.toISOString() }, 'Submission received.'));
  } catch (err) {
    next(err);
  }
});

/* ---------- FILE UPLOAD ---------- */

/** POST /api/submissions/upload — scanned answer sheet upload (multipart) */
router.post('/upload', requireRole('student'), loadStudent, (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createError(`File exceeds ${env.UPLOAD.maxSizeMb} MB limit.`, 'PAYLOAD_TOO_LARGE'));
      }
      return next(err);
    }
    try {
      if (!req.file) return next(createError('No file was uploaded.', 'VALIDATION_ERROR'));
      const { originalname, filename, path: storedPath, mimetype, size } = req.file;

      // Staged on disk only: the answer does not exist until the student submits,
      // at which point the file is attached to the correct answer.
      res.json(
        createSuccess(
          {
            fileName: originalname,
            storedName: filename,
            url: storedPath,
            mimeType: mimetype,
            sizeBytes: size,
          },
          'File uploaded.'
        )
      );
    } catch (e) {
      next(e);
    }
  });
});

/** GET /api/submissions/:id/status — processing status for one submission */
router.get('/:id/status', requireRole('student'), loadStudent, async (req, res, next) => {
  try {
    const row = await one(
      `SELECT s.id, s.status, s.submitted_at, s.attempt_number,
              a.title AS assessment_title, a.subject
       FROM submissions s
       JOIN assessments a ON a.id = s.assessment_id
       WHERE s.id = $1 AND s.student_id = $2`,
      [req.params.id, req.student.id]
    );
    if (!row) return next(createError('Submission not found.', 'NOT_FOUND'));

    const history = await many(
      `SELECT old_status, new_status, note, created_at
       FROM status_history WHERE submission_id = $1 ORDER BY created_at`,
      [row.id]
    );

    res.json(createSuccess({
      id: row.id,
      status: row.status,
      attemptNumber: Number(row.attempt_number),
      submittedAt: row.submitted_at.toISOString(),
      assessmentTitle: row.assessment_title,
      subject: row.subject,
      history: history.map((h) => ({
        from: h.old_status ?? null,
        to: h.new_status,
        note: h.note,
        at: h.created_at.toISOString(),
      })),
    }));
  } catch (err) {
    next(err);
  }
});

export default router;
