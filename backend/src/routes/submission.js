import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { many, one, tx } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';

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

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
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
          const file = await db.one(
            `SELECT id, stored_name, stored_path, mime_type, size_bytes, original_name
             FROM uploaded_files uf
             JOIN answers an ON an.id = uf.answer_id
             JOIN submissions s ON s.id = an.submission_id
             WHERE s.assessment_id = $1 AND s.student_id = $2 AND uf.original_name = $3
             LIMIT 1`,
            [assessmentId, req.student.id, a.fileName]
          ).catch(() => null);
          if (file) {
            await db.query(
              `INSERT INTO uploaded_files (answer_id, original_name, stored_name, stored_path, mime_type, size_bytes)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT DO NOTHING`,
              [answer.id, file.original_name, file.stored_name, file.stored_path, file.mime_type, file.size_bytes]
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

      const pending = await one(
        `SELECT a.id AS answer_id
         FROM answer_drafts d
         JOIN answers a ON a.submission_id IN (
           SELECT id FROM submissions WHERE assessment_id = d.assessment_id AND student_id = d.student_id
         )
         WHERE d.student_id = $1 AND d.file_name = $2
         LIMIT 1`,
        [req.student.id, originalname]
      );
      const answerId = pending?.answer_id ?? null;

      const saved = await tx(async (db) => {
        const row = await db.one(
          `INSERT INTO uploaded_files (answer_id, original_name, stored_name, stored_path, mime_type, size_bytes)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, original_name AS "fileName", stored_path AS "url", mime_type AS "mimeType", size_bytes AS "sizeBytes"`,
          [answerId, originalname, filename, storedPath, mimetype, size]
        );
        return row;
      });

      res.json(createSuccess(saved, 'File uploaded.'));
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
