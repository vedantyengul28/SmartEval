import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { many, one, tx } from '../config/db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';
import { isPdf, inspectPdf, inspectImage, HEAD_BYTES, TAIL_BYTES } from '../utils/pdfSafety.js';
import { processBulkJob, regroupJob, assignPagesToStudent } from '../services/bulkProcessor.js';

/**
 * Bulk answer-sheet processing (offline examination workflow).
 *
 * Non-teaching staff and teachers upload one combined class PDF or several
 * per-student PDFs. Each upload opens a `bulk_jobs` record; every page is then
 * rasterised, OCR'd (TrOCR), its roll number detected and contiguous pages are
 * grouped per student. Staff resolve identification/grouping exceptions here;
 * only teachers may approve marks or publish results (enforced elsewhere).
 */
const router = Router();

const BULK_DIR = path.resolve(env.UPLOAD.dir, 'bulk');
if (!fs.existsSync(BULK_DIR)) fs.mkdirSync(BULK_DIR, { recursive: true });

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

// Class-wide PDFs are much larger than a single answer sheet; this matches the
// 200 MB client-side limit on the bulk upload screen.
const MAX_BULK_BYTES = 200 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, BULK_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BULK_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME.has(file.mimetype) || !ALLOWED_EXT.has(ext)) {
      return cb(createError('Unsupported file type. Upload a PDF, PNG or JPG.', 'VALIDATION_ERROR'));
    }
    cb(null, true);
  },
});

/** Read only the head and tail slices of a file (never the whole 200 MB upload). */
async function readHeadTail(filePath) {
  const fh = await fs.promises.open(filePath, 'r');
  try {
    const { size } = await fh.stat();
    const headLen = Math.min(HEAD_BYTES, size);
    const head = Buffer.alloc(headLen);
    if (headLen) await fh.read(head, 0, headLen, 0);
    const tailLen = Math.min(TAIL_BYTES, size);
    const tail = Buffer.alloc(tailLen);
    if (tailLen) await fh.read(tail, 0, tailLen, Math.max(0, size - tailLen));
    return { head, tail };
  } finally {
    await fh.close();
  }
}

/** Stream a file through SHA-256 so a large upload is never buffered in memory. */
function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * Reject a corrupted / password-protected PDF (or invalid image) before it is
 * ever queued. Returns `null` when the file looks usable, or a ready-to-throw
 * error otherwise.
 */
async function screenUploadedFile(file) {
  try {
    const { head, tail } = await readHeadTail(file.path);
    const result = isPdf(file.mimetype, file.originalname)
      ? inspectPdf(head, tail)
      : inspectImage(head);
    return result.ok ? null : createError(result.message, result.code);
  } catch {
    return createError('The uploaded file could not be read; it may be corrupted.', 'PDF_CORRUPTED');
  }
}

// Everyone signed in may reach the module; the per-route guards below decide
// who may upload/monitor. `admin` is included read-only so it can audit jobs.
router.use(authenticate, mediumLimiter, requireRole('teacher', 'staff', 'admin'));

const GROUP_STATUS = {
  Pending: 'Processing',
  Processing: 'Processing',
  'Needs Review': 'Manual Review',
  Completed: 'Completed',
  Failed: 'Failed',
};

/**
 * A job is visible to:
 *   - admin  — every job,
 *   - teacher — jobs they uploaded or jobs for an assessment they own,
 *   - staff  — only the jobs they uploaded.
 * The returned SQL fragment expects the job alias `j` and the assessment alias
 * `a`. `idx` is the placeholder number bound to the caller's user id (1 when the
 * user id is the first parameter, 2 when a resource id already occupies $1).
 */
function scopeWhere(user, idx = 1) {
  if (user.role === 'admin') return 'TRUE';
  if (user.role === 'teacher') return `(j.teacher_id = $${idx} OR a.teacher_id = $${idx})`;
  return `j.teacher_id = $${idx}`;
}

/** Load a job and confirm the caller is allowed to see it. */
async function loadJobForUser(jobId, user) {
  const job = await one(
    `SELECT j.*, a.teacher_id AS assessment_teacher_id, a.title AS assessment_title
     FROM bulk_jobs j
     LEFT JOIN assessments a ON a.id = j.assessment_id
     WHERE j.id = $1`,
    [jobId]
  );
  if (!job) return null;
  const allowed =
    user.role === 'admin' ||
    job.teacher_id === user.id ||
    (user.role === 'teacher' && job.assessment_teacher_id === user.id);
  return allowed ? job : null;
}

function mapException(row) {
  return {
    id: row.id,
    type: row.type,
    fileName: row.file_name,
    page: row.page,
    scanUrl: row.scan_url,
    detectedRollNo: row.detected_roll_no ?? null,
    confidence: Number(row.confidence),
    problem: row.problem,
    detectedText: row.detected_text,
    suggestedStudentId: row.suggested_student_id ?? null,
    severity: row.severity,
    createdAt: row.created_at.toISOString(),
    resolved: Boolean(row.resolved),
    resolution: row.resolution ?? undefined,
  };
}

function mapPage(row) {
  return {
    id: row.id,
    fileId: row.file_id,
    fileName: row.file_name ?? '',
    pageNumber: row.page_number,
    ocrText: row.ocr_text ?? '',
    ocrConfidence: Number(row.ocr_confidence),
    detectedRollNo: row.detected_roll_no ?? null,
    status: row.status,
    matchedStudentId: row.matched_student_id ?? null,
    studentName: row.student_name ?? null,
    rollNo: row.roll_no ?? null,
    submissionId: row.submission_id ?? null,
    groupKey: row.group_key ?? null,
    questionId: row.question_id ?? null,
    error: row.error ?? null,
    imageUrl: `/api/bulk-jobs/pages/${row.id}/image`,
  };
}

/** GET /api/bulk-jobs/current — the caller's most recent upload job. */
router.get('/current', async (req, res, next) => {
  try {
    const job = await one(
      `SELECT j.*, a.title AS assessment_title
       FROM bulk_jobs j
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE ${scopeWhere(req.user)}
       ORDER BY j.created_at DESC
       LIMIT 1`,
      [req.user.id]
    );
    if (!job) return next(createError('No bulk processing job found.', 'NOT_FOUND'));

    const groups = await many(
      `SELECT p.group_key, p.detected_roll_no, p.status, u.name AS student_name,
              COUNT(*)::int AS pages, AVG(p.ocr_confidence)::float AS confidence
       FROM bulk_pages p
       LEFT JOIN students st ON st.id = p.matched_student_id
       LEFT JOIN users u ON u.id = st.user_id
       WHERE p.job_id = $1
       GROUP BY p.group_key, p.detected_roll_no, p.status, u.name
       ORDER BY MIN(p.page_number)`,
      [job.id]
    );

    res.json(createSuccess({
      id: job.id,
      fileName: job.file_name,
      fileSizeMB: Math.round((Number(job.size_bytes) / (1024 * 1024)) * 10) / 10,
      assessmentTitle: job.assessment_title ?? '',
      questionLabel: '',
      uploadedAt: job.created_at.toISOString(),
      totalPages: Number(job.total_pages),
      processedPages: Number(job.processed_pages),
      studentsIdentified: Number(job.students_identified),
      needsReview: Number(job.needs_review),
      failedPages: Number(job.failed_pages),
      groups: groups.map((g) => ({
        rollNo: g.group_key ?? g.detected_roll_no ?? '',
        studentName: g.student_name ?? 'Unmatched',
        pages: `${g.pages}`,
        ocrConfidence: Math.round((Number(g.confidence) || 0) * 100),
        evaluation: g.status === 'Completed' ? 'Evaluated' : 'Pending OCR',
        status: GROUP_STATUS[g.status] ?? 'Processing',
      })),
    }));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/overview — bulk-processing dashboard metrics. */
router.get('/overview', async (req, res, next) => {
  try {
    const where = scopeWhere(req.user);
    const params = [req.user.id];

    const jobs = await many(
      `SELECT j.id, j.file_name, j.status, j.ocr_status, j.total_pages, j.processed_pages,
              j.students_identified, j.needs_review, j.failed_pages, j.created_at,
              a.title AS assessment_title
       FROM bulk_jobs j
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE ${where}
       ORDER BY j.created_at DESC
       LIMIT 50`,
      params
    );

    const totals = await one(
      `SELECT
         (SELECT COUNT(*)::int FROM bulk_job_files f JOIN bulk_jobs j ON j.id = f.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id WHERE ${where}) AS total_files,
         (SELECT COUNT(*)::int FROM bulk_pages p JOIN bulk_jobs j ON j.id = p.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id WHERE ${where}) AS total_pages,
         (SELECT COUNT(*)::int FROM bulk_pages p JOIN bulk_jobs j ON j.id = p.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id
            WHERE ${where} AND p.status = 'Completed') AS grouped_pages,
         (SELECT COUNT(DISTINCT p.submission_id)::int FROM bulk_pages p JOIN bulk_jobs j ON j.id = p.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id
            WHERE ${where} AND p.submission_id IS NOT NULL) AS grouped_sheets,
         (SELECT COUNT(*)::int FROM bulk_pages p JOIN bulk_jobs j ON j.id = p.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id
            WHERE ${where} AND p.status = 'Pending') AS pending_pages,
         (SELECT COUNT(*)::int FROM bulk_pages p JOIN bulk_jobs j ON j.id = p.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id
            WHERE ${where} AND p.status = 'Needs Review' AND p.matched_student_id IS NULL) AS unidentified_pages,
         (SELECT COUNT(*)::int FROM bulk_job_files f JOIN bulk_jobs j ON j.id = f.job_id
            LEFT JOIN assessments a ON a.id = j.assessment_id
            WHERE ${where} AND f.status = 'Failed') AS failed_files`,
      params
    );

    const exRow = await one(
      `SELECT
         COUNT(*) FILTER (WHERE e.type = 'Missing Roll Number' AND e.resolved = FALSE)::int AS missing_rolls,
         COUNT(*) FILTER (WHERE e.resolved = FALSE)::int AS open_exceptions
       FROM bulk_exceptions e
       JOIN bulk_jobs j ON j.id = e.job_id
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE ${where}`,
      params
    );

    const studentsIdentified = jobs.reduce((sum, j) => sum + Number(j.students_identified), 0);

    res.json(createSuccess({
      metrics: {
        totalFiles: totals.total_files,
        totalPages: totals.total_pages,
        pagesGrouped: totals.grouped_pages,
        groupedSheets: totals.grouped_sheets,
        studentsIdentified,
        pending: totals.pending_pages,
        failed: totals.failed_files,
        missingRolls: exRow.missing_rolls,
        unidentified: totals.unidentified_pages,
        manualCorrections: exRow.open_exceptions,
      },
      jobs: jobs.map((j) => ({
        id: j.id,
        fileName: j.file_name,
        assessmentTitle: j.assessment_title ?? '',
        status: j.status,
        ocrStatus: j.ocr_status,
        totalPages: Number(j.total_pages),
        processedPages: Number(j.processed_pages),
        studentsIdentified: Number(j.students_identified),
        needsReview: Number(j.needs_review),
        failedPages: Number(j.failed_pages),
        uploadedAt: j.created_at.toISOString(),
      })),
    }));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/assessments — examinations staff may upload sheets for. */
router.get('/assessments', async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT a.id, a.title, a.subject, a.mode, a.status, a.total_marks,
              (SELECT COUNT(*)::int FROM questions q WHERE q.assessment_id = a.id) AS question_count
       FROM assessments a
       WHERE a.status <> 'Draft' AND ($1::uuid IS NULL OR a.teacher_id = $1)
       ORDER BY a.updated_at DESC
       LIMIT 100`,
      [req.user.role === 'teacher' ? req.user.id : null]
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      title: r.title,
      subject: r.subject,
      mode: r.mode,
      status: r.status,
      totalMarks: Number(r.total_marks),
      questionCount: r.question_count,
    }))));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/students — class roster staff may map sheets to. */
router.get('/students', async (req, res, next) => {
  try {
    const assessmentId = typeof req.query.assessmentId === 'string' && req.query.assessmentId.trim() ?
    req.query.assessmentId.trim() :
    null;
    const rows = await many(
      `SELECT st.id, st.roll_no, st.division, st.program, u.name, u.email
       FROM students st
       JOIN users u ON u.id = st.user_id
       WHERE u.is_active = TRUE
         AND ($1::uuid IS NULL OR st.id IN (
           SELECT e.student_id FROM assessment_enrollments e WHERE e.assessment_id = $1
         ))
       ORDER BY st.roll_no`,
      [assessmentId]
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      rollNo: r.roll_no,
      name: r.name,
      email: r.email,
      division: r.division,
      program: r.program,
    }))));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs — upload history for this user. */
router.get('/', async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT j.id, j.file_name, j.total_pages, j.processed_pages, j.status, j.created_at,
              a.title AS assessment_title
       FROM bulk_jobs j
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE ${scopeWhere(req.user)}
       ORDER BY j.created_at DESC
       LIMIT 30`,
      [req.user.id]
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      fileName: r.file_name,
      assessmentTitle: r.assessment_title ?? '',
      uploadedAt: r.created_at.toISOString(),
      totalPages: Number(r.processed_pages) || Number(r.total_pages),
      status: r.status === 'Uploaded' ? 'Processing' : r.status,
    }))));
  } catch (err) {
    next(err);
  }
});

/** POST /api/bulk-jobs — upload a class answer-sheet file and open a job. */
router.post('/', requireRole('teacher', 'staff'), (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createError(`File exceeds ${Math.round(MAX_BULK_BYTES / (1024 * 1024))} MB limit.`, 'PAYLOAD_TOO_LARGE'));
      }
      return next(err);
    }
    try {
      if (!req.file) return next(createError('No file was uploaded.', 'VALIDATION_ERROR'));
      const { originalname, filename, path: storedPath, mimetype, size } = req.file;

      // Reject a corrupted / password-protected PDF (or invalid image) up front
      // instead of letting the job fail later in the background.
      const screenError = await screenUploadedFile(req.file);
      if (screenError) {
        await fs.promises.unlink(storedPath).catch(() => {});
        return next(screenError);
      }

      const assessmentIdInput = typeof req.body?.assessmentId === 'string' ? req.body.assessmentId.trim() : '';
      const assessmentTitle = typeof req.body?.assessmentTitle === 'string' ? req.body.assessmentTitle.trim() : '';

      let assessmentId = null;
      if (assessmentIdInput) {
        const a = await one(
          `SELECT id FROM assessments
           WHERE id = $1 AND ($2::uuid IS NULL OR teacher_id = $2)`,
          [assessmentIdInput, req.user.role === 'teacher' ? req.user.id : null]
        );
        if (!a) return next(createError('The selected assessment does not exist.', 'VALIDATION_ERROR'));
        assessmentId = a.id;
      } else if (assessmentTitle) {
        const a = await one(
          'SELECT id FROM assessments WHERE title = $1 AND ($2::uuid IS NULL OR teacher_id = $2) LIMIT 1',
          [assessmentTitle, req.user.role === 'teacher' ? req.user.id : null]
        );
        assessmentId = a?.id ?? null;
      }

      // Duplicate-upload protection: the same file (by content hash) uploaded
      // again for the same assessment by the same user is refused, which
      // catches the common "clicked upload twice" mistake. A different staff
      // member uploading the same class PDF is still allowed.
      const contentHash = await sha256File(storedPath);
      const duplicate = await one(
        `SELECT f.original_name, j.created_at
         FROM bulk_job_files f
         JOIN bulk_jobs j ON j.id = f.job_id
         WHERE f.content_hash = $1
           AND j.teacher_id = $2
           AND j.assessment_id IS NOT DISTINCT FROM $3
         ORDER BY j.created_at DESC
         LIMIT 1`,
        [contentHash, req.user.id, assessmentId]
      );
      if (duplicate) {
        await fs.promises.unlink(storedPath).catch(() => {});
        return next(createError(
          'This file has already been uploaded for this assessment. Duplicate uploads are not allowed.',
          'DUPLICATE_UPLOAD'
        ));
      }

      const created = await tx(async (db) => {
        const job = await db.one(
          `INSERT INTO bulk_jobs (teacher_id, assessment_id, file_name, stored_name, stored_path, mime_type, size_bytes, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'Uploaded'::bulk_job_status)
           RETURNING id, created_at`,
          [req.user.id, assessmentId, originalname, filename, storedPath, mimetype, size]
        );
        await db.query(
          `INSERT INTO bulk_job_files (job_id, original_name, stored_name, stored_path, mime_type, size_bytes, status, content_hash)
           VALUES ($1, $2, $3, $4, $5, $6, 'Pending'::bulk_file_status, $7)`,
          [job.id, originalname, filename, storedPath, mimetype, size, contentHash]
        );
        return job;
      });

      // Kick off real OCR + roll-number detection. Best-effort and non-blocking:
      // the uploader can watch progress via GET /api/bulk-jobs/current, and a
      // failure never breaks the upload itself (the file stays on disk).
      if (process.env.AI_AUTO_OCR !== 'false') {
        processBulkJob(created.id).catch(() => {});
      }

      res.status(201).json(createSuccess({
        id: created.id,
        fileName: originalname,
        sizeBytes: Number(size),
        assessmentId,
        ocrStatus: process.env.AI_AUTO_OCR === 'false' ? 'pending' : 'in_progress',
      }, 'File uploaded. OCR and roll-number detection have started.'));
    } catch (e) {
      next(e);
    }
  });
});

/** GET /api/bulk-jobs/exceptions — manual-review queue. */
router.get('/exceptions', async (req, res, next) => {
  try {
    const params = [req.user.id];
    let where = 'j.teacher_id = $1';
    if (req.user.role === 'teacher') where = '(j.teacher_id = $1 OR a.teacher_id = $1)';
    if (req.user.role === 'admin') where = 'TRUE';

    const rows = await many(
      `SELECT e.*
       FROM bulk_exceptions e
       JOIN bulk_jobs j ON j.id = e.job_id
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE ${where}
       ORDER BY e.resolved, e.created_at DESC`,
      params
    );
    res.json(createSuccess(rows.map(mapException)));
  } catch (err) {
    next(err);
  }
});

/** POST /api/bulk-jobs/exceptions/:id/resolve — manual correction. */
router.post('/exceptions/:id/resolve', requireRole('teacher', 'staff'), async (req, res, next) => {
  try {
    const { resolution, studentId } = req.body ?? {};
    if (typeof resolution !== 'string' || !resolution.trim()) {
      return next(createError('A resolution note is required.', 'VALIDATION_ERROR'));
    }

    const existing = await one(
      `SELECT e.id, e.file_id, e.page, e.job_id
       FROM bulk_exceptions e
       JOIN bulk_jobs j ON j.id = e.job_id
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE e.id = $1 AND ${scopeWhere(req.user, 2)}`,
      [req.params.id, req.user.id]
    );
    if (!existing) return next(createError('Exception not found.', 'NOT_FOUND'));

    let resolutionText = resolution.trim();
    if (studentId) {
      const stu = await one(
        `SELECT st.roll_no, st.id, u.name
         FROM students st JOIN users u ON u.id = st.user_id
         WHERE st.id = $1`,
        [studentId]
      );
      if (!stu) return next(createError('The selected student does not exist.', 'VALIDATION_ERROR'));
      resolutionText = `${resolutionText} \u2192 ${stu.roll_no} \u00b7 ${stu.name}`;

      // Assign the referenced page and any following roll-less continuation
      // pages of the same file, mirroring how automatic grouping works.
      const pages = await many(
        `SELECT id, page_number, detected_roll_no
         FROM bulk_pages
         WHERE file_id = $1 AND page_number >= $2
         ORDER BY page_number`,
        [existing.file_id, existing.page]
      );
      const pageIds = [];
      for (const p of pages) {
        if (pageIds.length && p.detected_roll_no) break;
        pageIds.push(p.id);
        if (pageIds.length === 1 && p.page_number !== existing.page) break;
      }
      if (pageIds.length) {
        await assignPagesToStudent({ jobId: existing.job_id, pageIds, studentId });
      }
    }

    const updated = await tx(async (db) => {
      const row = await db.one(
        `UPDATE bulk_exceptions
         SET resolved = TRUE,
             resolution = $1,
             resolved_by = $2,
             resolved_at = NOW(),
             suggested_student_id = COALESCE($3, suggested_student_id)
         WHERE id = $4
         RETURNING *`,
        [resolutionText, req.user.id, studentId ?? null, req.params.id]
      );
      if (studentId && existing.file_id) {
        await db.query(
          `UPDATE bulk_job_files SET
             status = CASE WHEN EXISTS (
               SELECT 1 FROM bulk_pages WHERE file_id = $1 AND matched_student_id IS NULL
             ) THEN 'Needs Review'::bulk_file_status ELSE 'Completed'::bulk_file_status END
           WHERE id = $1`,
          [existing.file_id]
        );
      }
      return row;
    });

    res.json(createSuccess(mapException(updated), 'Exception resolved.'));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/files/:fileId — stream the original uploaded PDF/image. */
router.get('/files/:fileId', async (req, res, next) => {
  try {
    const file = await one(
      `SELECT f.stored_path, f.original_name, f.mime_type
       FROM bulk_job_files f
       JOIN bulk_jobs j ON j.id = f.job_id
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE f.id = $1 AND ${scopeWhere(req.user, 2)}`,
      [req.params.fileId, req.user.id]
    );
    if (!file) return next(createError('File not found.', 'NOT_FOUND'));

    const absolute = path.resolve(file.stored_path);
    if (!fs.existsSync(absolute)) return next(createError('File is no longer available.', 'NOT_FOUND'));

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_name)}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    fs.createReadStream(absolute).pipe(res);
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/pages/:pageId/image — stream one scanned page. */
router.get('/pages/:pageId/image', async (req, res, next) => {
  try {
    const page = await one(
      `SELECT p.image_path, f.stored_path, f.mime_type, f.original_name
       FROM bulk_pages p
       JOIN bulk_job_files f ON f.id = p.file_id
       JOIN bulk_jobs j ON j.id = p.job_id
       LEFT JOIN assessments a ON a.id = j.assessment_id
       WHERE p.id = $1 AND ${scopeWhere(req.user, 2)}`,
      [req.params.pageId, req.user.id]
    );
    if (!page) return next(createError('Page not found.', 'NOT_FOUND'));

    const candidates = [page.image_path, page.stored_path].filter(Boolean).map((p) => path.resolve(p));
    const absolute = candidates.find((p) => fs.existsSync(p));
    if (!absolute) return next(createError('Page image is no longer available.', 'NOT_FOUND'));

    // `mime_type` describes the uploaded file (often a PDF); the stored page
    // image is a PNG, so the type must follow the file actually served — a PDF
    // sent as `application/pdf` cannot be rendered in an <img>.
    const ext = path.extname(absolute).toLowerCase();
    const type =
      ext === '.png' ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
      : page.mime_type || 'application/octet-stream';

    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, max-age=300');
    fs.createReadStream(absolute).pipe(res);
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/:id — job detail with grouped students and pages. */
router.get('/:id', async (req, res, next) => {
  try {
    const job = await loadJobForUser(req.params.id, req.user);
    if (!job) return next(createError('Bulk job not found.', 'NOT_FOUND'));

    const pages = await many(
      `SELECT p.*, f.original_name AS file_name, u.name AS student_name, st.roll_no
       FROM bulk_pages p
       JOIN bulk_job_files f ON f.id = p.file_id
       LEFT JOIN students st ON st.id = p.matched_student_id
       LEFT JOIN users u ON u.id = st.user_id
       WHERE p.job_id = $1
       ORDER BY f.created_at, p.page_number`,
      [job.id]
    );

    const files = await many(
      `SELECT id, original_name, status, page_count, group_count, error, retry_count
       FROM bulk_job_files WHERE job_id = $1 ORDER BY created_at`,
      [job.id]
    );

    res.json(createSuccess({
      id: job.id,
      fileName: job.file_name,
      assessmentId: job.assessment_id,
      assessmentTitle: job.assessment_title ?? '',
      status: job.status,
      ocrStatus: job.ocr_status,
      uploadedAt: job.created_at.toISOString(),
      totalPages: Number(job.total_pages),
      processedPages: Number(job.processed_pages),
      studentsIdentified: Number(job.students_identified),
      needsReview: Number(job.needs_review),
      failedPages: Number(job.failed_pages),
      files: files.map((f) => ({
        id: f.id,
        fileName: f.original_name,
        status: f.status,
        pageCount: Number(f.page_count),
        groupCount: Number(f.group_count),
        retryCount: Number(f.retry_count),
        fileUrl: `/api/bulk-jobs/files/${f.id}`,
        error: f.error ?? null,
      })),
      pages: pages.map(mapPage),
    }));
  } catch (err) {
    next(err);
  }
});

/** GET /api/bulk-jobs/:id/pages — flat page list for the correction UI. */
router.get('/:id/pages', async (req, res, next) => {
  try {
    const job = await loadJobForUser(req.params.id, req.user);
    if (!job) return next(createError('Bulk job not found.', 'NOT_FOUND'));

    const rows = await many(
      `SELECT p.*, f.original_name AS file_name, u.name AS student_name, st.roll_no
       FROM bulk_pages p
       JOIN bulk_job_files f ON f.id = p.file_id
       LEFT JOIN students st ON st.id = p.matched_student_id
       LEFT JOIN users u ON u.id = st.user_id
       WHERE p.job_id = $1
       ORDER BY f.created_at, p.page_number`,
      [job.id]
    );
    res.json(createSuccess(rows.map(mapPage)));
  } catch (err) {
    next(err);
  }
});

/** POST /api/bulk-jobs/:id/process — (re)run OCR + roll-number detection. */
router.post('/:id/process', requireRole('teacher', 'staff'), async (req, res, next) => {
  try {
    const job = await loadJobForUser(req.params.id, req.user);
    if (!job) return next(createError('Bulk job not found.', 'NOT_FOUND'));

    const summary = await processBulkJob(job.id);
    res.json(createSuccess(summary, 'Bulk OCR processing finished.'));
  } catch (err) {
    next(err);
  }
});

/** POST /api/bulk-jobs/:id/regroup — re-group stored pages (no re-OCR). */
router.post('/:id/regroup', requireRole('teacher', 'staff'), async (req, res, next) => {
  try {
    const job = await loadJobForUser(req.params.id, req.user);
    if (!job) return next(createError('Bulk job not found.', 'NOT_FOUND'));

    const summary = await regroupJob(job.id);
    res.json(createSuccess(summary, 'Answer sheets re-grouped.'));
  } catch (err) {
    next(err);
  }
});

/** POST /api/bulk-jobs/:id/assign-pages — assign pages to a student. */
router.post('/:id/assign-pages', requireRole('teacher', 'staff'), async (req, res, next) => {
  try {
    const job = await loadJobForUser(req.params.id, req.user);
    if (!job) return next(createError('Bulk job not found.', 'NOT_FOUND'));

    const { studentId, pageIds } = req.body ?? {};
    if (!studentId || !Array.isArray(pageIds) || pageIds.length === 0) {
      return next(createError('A student and at least one page are required.', 'VALIDATION_ERROR'));
    }

    const result = await assignPagesToStudent({ jobId: job.id, pageIds, studentId });
    res.json(createSuccess(result, 'Pages assigned to the student.'));
  } catch (err) {
    next(err);
  }
});

export default router;
