/**
 * Authenticated access to answer-sheet scans.
 *
 * `uploaded_files.stored_path` is a raw path on the server disk, so it can never
 * be handed to a browser directly (the teacher workspace used to show a broken
 * image because of exactly that). Scans are exposed as file ids instead — see
 * `scan_pages` in `evaluationView.js` and `student.js` — and streamed back here
 * after an ownership check so a student can only read their own sheets.
 */
import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { one } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { createError } from '../utils/response.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/files/:id — stream one scanned answer sheet.
 *
 * The id is either an `uploaded_files` id (online answer upload) or a
 * `bulk_pages` id (one rasterised page of an offline answer sheet). Both are
 * resolved here so the teacher workspace can show online and offline scans
 * through the same viewer.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const uploaded = await one(
      `SELECT f.stored_path, f.original_name, f.mime_type,
              st.user_id AS student_user_id, a.teacher_id,
              NULL::uuid AS job_teacher_id
       FROM uploaded_files f
       JOIN answers an ON an.id = f.answer_id
       JOIN submissions s ON s.id = an.submission_id
       JOIN assessments a ON a.id = s.assessment_id
       JOIN students st ON st.id = s.student_id
       WHERE f.id = $1`,
      [req.params.id]
    );

    let file = uploaded;
    let isBulkPage = false;
    if (!file) {
      file = await one(
        `SELECT p.image_path AS stored_path, f.original_name, f.mime_type,
                st.user_id AS student_user_id, a.teacher_id, j.teacher_id AS job_teacher_id
         FROM bulk_pages p
         JOIN bulk_job_files f ON f.id = p.file_id
         JOIN bulk_jobs j ON j.id = p.job_id
         LEFT JOIN submissions s ON s.id = p.submission_id
         LEFT JOIN assessments a ON a.id = s.assessment_id
         LEFT JOIN students st ON st.id = s.student_id
         WHERE p.id = $1`,
        [req.params.id]
      );
      isBulkPage = Boolean(file);
    }
    if (!file) return next(createError('File not found.', 'NOT_FOUND'));

    const isOwnerTeacher = req.user.role === 'teacher' && file.teacher_id === req.user.id;
    const isOwnerStaff = Boolean(file.job_teacher_id) && file.job_teacher_id === req.user.id;
    const isOwnerStudent = req.user.role === 'student' && file.student_user_id === req.user.id;
    if (!isOwnerTeacher && !isOwnerStaff && !isOwnerStudent && req.user.role !== 'admin') {
      return next(createError('You do not have permission to view this file.', 'FORBIDDEN'));
    }

    const absolute = path.resolve(file.stored_path);
    if (!fs.existsSync(absolute)) {
      return next(createError('File is no longer available.', 'NOT_FOUND'));
    }

    // A bulk page is stored as a PNG even when the upload was a PDF, so the
    // type must follow the file actually served.
    const ext = path.extname(absolute).toLowerCase();
    const type = isBulkPage
      ? ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : file.mime_type || 'application/octet-stream'
      : file.mime_type || 'application/octet-stream';

    res.setHeader('Content-Type', type);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_name)}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    fs.createReadStream(absolute).pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;
