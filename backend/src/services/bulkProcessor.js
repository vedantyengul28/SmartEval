/**
 * Bulk answer-sheet processing (offline examination pipeline).
 *
 * A non-teaching staff member (or teacher) uploads either one combined PDF of a
 * whole class or several per-student PDFs. For every uploaded file this module:
 *
 *   1. rasterises the PDF and OCRs every page independently (TrOCR),
 *   2. detects one or more roll-number candidates per page,
 *   3. groups consecutive pages into a single student's answer sheet
 *      (a page without a roll number continues the current sheet, so sheets may
 *      have any number of pages — cover pages and supplements included),
 *   4. matches each group's roll number to a real, enrolled student,
 *   5. creates the student's submission + per-question answer rows and links
 *      the grouped pages to them, then
 *   6. asks the shared AI engine to score each answer (best-effort).
 *
 * Nothing is invented. A page whose owner cannot be identified is never
 * assigned automatically: it is marked for manual review and pushed to the
 * exceptions queue so staff can correct the roll number / grouping.
 */
import fs from 'node:fs';
import path from 'node:path';
import { many, one, query, tx } from '../config/db.js';
import { env } from '../config/env.js';
import { createError } from '../utils/response.js';
import { aiService } from './aiService.js';
import { runAiForAnswer } from './aiRunner.js';

// Candidate roll numbers such as 21BCS001, 2021CSB1104, CS21B001, 12345678.
const ROLL_RE = /\b([A-Z]{0,5}\d{2,5}[A-Z]{0,5}\d{0,6})\b/gi;

/**
 * Directory the AI service writes one PNG per rasterised page into. The backend
 * owns this location (it is the side that streams the scans to staff/teachers),
 * so it is passed to `/ocr` on every call instead of relying on the AI service
 * guessing a matching path.
 */
const PAGE_IMAGE_DIR = path.resolve(env.UPLOAD.dir, 'bulk', 'pages');
if (!fs.existsSync(PAGE_IMAGE_DIR)) fs.mkdirSync(PAGE_IMAGE_DIR, { recursive: true });

/**
 * Jobs currently being processed in this Node process. Guards against two
 * overlapping runs of the same job (e.g. the uploader pressing "Re-run OCR"
 * while the upload-triggered run is still going), which would otherwise race on
 * the per-page upserts and the crash-recovery signal below.
 */
const inFlightJobs = new Set();

/** Extract plausible roll-number tokens from a page's OCR text. */
export function extractRollCandidates(text) {
  const found = new Set();
  for (const match of String(text || '').matchAll(ROLL_RE)) {
    const value = match[1].toUpperCase();
    if (value.length >= 5 && value.length <= 20 && /\d/.test(value)) found.add(value);
  }
  return [...found];
}

/** Questions of an assessment, ordered so page N maps to question N. */
async function questionsForJob(assessmentId) {
  if (!assessmentId) return [];
  return many('SELECT id, number FROM questions WHERE assessment_id = $1 ORDER BY number', [assessmentId]);
}

/** All enrolled students matching any detected candidate (distinct). */
async function matchStudents(candidates, assessmentId) {
  if (!candidates.length) return [];
  const rows = await many(
    `SELECT DISTINCT st.id, st.roll_no
     FROM students st
     ${
       assessmentId
         ? 'JOIN assessment_enrollments e ON e.student_id = st.id AND e.assessment_id = $2'
         : ''
     }
     WHERE UPPER(st.roll_no) = ANY($1::text[])`,
    assessmentId ? [candidates, assessmentId] : [candidates]
  );
  return rows;
}

async function raiseException(db, { jobId, fileId, fileName, page, type, severity, problem, detectedText, rollNo, confidence }) {
  await db.query(
    `INSERT INTO bulk_exceptions
       (job_id, file_id, type, file_name, page, detected_roll_no, confidence, problem, detected_text, severity)
     VALUES ($1, $2, $3::bulk_exception_type, $4, $5, $6, $7, $8, $9, $10::bulk_exception_severity)`,
    [jobId, fileId, type, fileName, page, rollNo ?? null, confidence ?? 0, problem, detectedText ?? '', severity]
  );
}

/**
 * Split a file's pages into student groups.
 *
 * Pages are walked in order. A page carrying a roll number starts (or, on a
 * repeat, joins) that student's group; a page without a roll number continues
 * the group it follows. Pages that appear before any roll number form their own
 * unassigned group so they are never silently attributed to a student.
 *
 * A roll that reappears *after pages of a different student* (`repeated`) means
 * either two answer sheets share the roll number or the pages are out of order.
 * Both are ambiguous, so the group is never trusted — see `resolveGroups`.
 */
export function groupPages(pages) {
  const groups = [];
  const byRoll = new Map();
  let current = null;

  for (const page of pages) {
    const roll = page.rolls[0] ?? null;
    if (roll) {
      let group = byRoll.get(roll);
      if (!group) {
        group = { roll, rolls: new Set(), pages: [], repeated: false };
        byRoll.set(roll, group);
        groups.push(group);
      } else if (!current || current.roll !== roll) {
        // The roll resumes after another student's group intervened.
        group.repeated = true;
      }
      page.rolls.forEach((r) => group.rolls.add(r));
      group.pages.push(page);
      current = group;
    } else if (current) {
      current.pages.push(page);
    } else {
      const group = { roll: null, rolls: new Set(), pages: [page], repeated: false };
      groups.push(group);
      current = group;
    }
  }
  return groups;
}

/** Find or create the single offline submission for (assessment, student). */
async function ensureOfflineSubmission(db, assessmentId, studentId) {
  const existing = await db.one(
    `SELECT id FROM submissions
     WHERE assessment_id = $1 AND student_id = $2
     ORDER BY attempt_number DESC LIMIT 1`,
    [assessmentId, studentId]
  );
  if (existing) return existing.id;

  const submission = await db.one(
    `INSERT INTO submissions (assessment_id, student_id, attempt_number, status, source, submitted_at)
     VALUES ($1, $2, 1, 'Submitted'::evaluation_status, 'offline', NOW())
     RETURNING id`,
    [assessmentId, studentId]
  );
  await db.query(
    `INSERT INTO status_history (submission_id, old_status, new_status, note)
     VALUES ($1, NULL, 'Submitted'::evaluation_status, 'Offline bulk upload')`,
    [submission.id]
  );
  return submission.id;
}

/**
 * A question marker on a scanned page: "Q1", "Q.1", "Q 1)", "Question 2.",
 * "Ans 3", "Answer 4:". Only explicit markers are trusted — a bare "1." is too
 * easily a list item or a page number, so it is deliberately NOT matched.
 */
const QUESTION_MARKER_RE = /\b(?:q(?:uestion)?|ans(?:wer)?)\s*[.:#-]?\s*(\d{1,2})\b/gi;

/**
 * Every explicit question marker in a transcript, with its position. An answer
 * sheet may carry several markers (a left-margin "Q1." and "Q2." labelling two
 * answers on the same page), so the position lets the caller split the text.
 */
function markerOccurrences(text) {
  const found = [];
  for (const match of String(text || '').matchAll(QUESTION_MARKER_RE)) {
    found.push({ number: Number(match[1]), index: match.index, end: match.index + match[0].length });
  }
  return found;
}

/**
 * Split one page's transcript into the answers it carries. Each marker starts a
 * section that runs up to the next marker; the text before the first marker is
 * the repeated sheet header/footer boilerplate and is dropped. Only markers
 * naming a real question of this assessment survive (`numberToId`). Returns an
 * empty list when the page carries no marker at all, so the caller can fall
 * back to positional mapping.
 */
function splitPageIntoSections(text, numberToId) {
  const markers = markerOccurrences(text);
  if (!markers.length) return [];
  const body = String(text || '');
  const sections = [];
  for (let i = 0; i < markers.length; i += 1) {
    const from = markers[i].end;
    const to = i + 1 < markers.length ? markers[i + 1].index : body.length;
    sections.push({
      questionId: numberToId.get(markers[i].number) ?? null,
      text: body.slice(from, to).trim(),
    });
  }
  return sections;
}

/** First explicit question number found in a page's transcript, or null. */
export function detectQuestionNumber(text) {
  const first = markerOccurrences(text)[0];
  return first ? first.number : null;
}

/**
 * Decide which question each page of one student's sheet answers.
 *
 * Returns `assignments` (aligned with `pages`: the question id for each page)
 * and `flagged` (whether that page's question is uncertain). A page that has no
 * marker of its own continues the previous page's question (a supplementary
 * sheet); a page whose question cannot be determined is flagged rather than
 * silently attached to a guessed question.
 */
export function mapPagesToQuestions(pages, questions) {
  const assignments = new Array(pages.length).fill(null);
  const flagged = new Array(pages.length).fill(false);
  if (!questions.length || !pages.length) return { assignments, flagged };

  const numberToIndex = new Map();
  questions.forEach((q, i) => numberToIndex.set(Number(q.number), i));
  const hasMarker = pages.some((p) => detectQuestionNumber(p.text) !== null);

  if (!hasMarker) {
    // No numbering at all: fall back to position (page N → question N). This is
    // only trusted when the counts line up; otherwise every page is flagged.
    pages.forEach((page, i) => {
      assignments[i] = questions[Math.min(i, questions.length - 1)].id;
      if (pages.length !== questions.length) flagged[i] = true;
    });
    return { assignments, flagged };
  }

  let current = -1;
  pages.forEach((page, i) => {
    const detected = detectQuestionNumber(page.text);
    if (detected !== null && numberToIndex.has(detected)) {
      current = numberToIndex.get(detected);
    } else if (current === -1) {
      // A page before the first identifiable answer: position is a guess.
      current = Math.min(i, questions.length - 1);
      flagged[i] = true;
    }
    // Otherwise the page continues the question of the page before it.
    assignments[i] = questions[current].id;
  });
  return { assignments, flagged };
}

/**
 * Store the grouped sheet against the assessment's questions.
 *
 * A single page often carries several answers at once (a combined sheet labels
 * each answer with "Q1.", "Q2.", ...), so the page's text is split at every
 * explicit marker and each section is filed under the question it names; a
 * question whose answer continues on a later page has its sections concatenated
 * in reading order. Only when a sheet carries no marker at all does the mapping
 * fall back to one question per page by position — and then a count mismatch
 * flags the page rather than silently guessing. Nothing is invented: every page
 * stays available through `bulk_pages` for correction.
 *
 * Returns the pages whose question could not be determined confidently so the
 * caller can flag them for manual review.
 */
async function applySheetToAnswers(db, submissionId, questions, pages) {
  if (!questions.length || !pages.length) return { flagged: 0, flaggedPages: [] };

  const numberToId = new Map(questions.map((q) => [Number(q.number), q.id]));
  const textByQuestion = new Map(questions.map((q) => [q.id, []]));
  const confByQuestion = new Map(questions.map((q) => [q.id, []]));
  const pageQuestion = new Array(pages.length).fill(null);
  let flagged = new Array(pages.length).fill(false);

  const add = (qid, text, confidence) => {
    if (!qid) return;
    if (text) textByQuestion.get(qid)?.push(text);
    const c = Number(confidence);
    if (Number.isFinite(c)) confByQuestion.get(qid)?.push(c);
  };

  // 1. Explicit markers win: split every page at its markers so a page that
  //    answers several questions feeds each of them.
  let markerSections = 0;
  pages.forEach((page, i) => {
    for (const section of splitPageIntoSections(page.text, numberToId)) {
      if (!section.questionId) continue;
      markerSections += 1;
      add(section.questionId, section.text, page.confidence);
      if (pageQuestion[i] === null) pageQuestion[i] = section.questionId;
    }
  });

  if (!markerSections) {
    // 2. No markers at all: fall back to one question per page by position. A
    //    single unmarked page is handed to every question (the teacher splits
    //    it); otherwise page N maps to question N, but only when the counts
    //    line up — a mismatch flags the page instead of guessing.
    const singleWhole = pages.length === 1 && questions.length > 1;
    const result = singleWhole
      ? { assignments: [questions[0].id], flagged: [false] }
      : mapPagesToQuestions(pages, questions);
    flagged = result.flagged;
    pages.forEach((page, i) => {
      const qid = result.assignments[i];
      pageQuestion[i] = qid;
      if (singleWhole) questions.forEach((q) => add(q.id, page.text, page.confidence));
      else add(qid, page.text, page.confidence);
    });
  }

  for (const q of questions) {
    const parts = textByQuestion.get(q.id) ?? [];
    const confs = confByQuestion.get(q.id) ?? [];
    const text = parts.join('\n\n').trim();
    const confidence = confs.length ? confs.reduce((s, c) => s + c, 0) / confs.length : null;
    // eslint-disable-next-line no-await-in-loop
    await db.query(
      `INSERT INTO answers (submission_id, question_id, ocr_text, ocr_confidence)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (submission_id, question_id) DO UPDATE SET
         ocr_text = EXCLUDED.ocr_text,
         ocr_confidence = EXCLUDED.ocr_confidence,
         updated_at = NOW()`,
      [submissionId, q.id, text || null, confidence]
    );
  }

  // Persist each page's primary question link; flag the ones that are uncertain
  // so they are never presented as a confident mapping.
  const flaggedPages = [];
  for (let i = 0; i < pages.length; i += 1) {
    if (!pages[i].id) continue;
    const uncertain = Boolean(flagged[i]);
    if (uncertain) flaggedPages.push(pages[i]);
    // eslint-disable-next-line no-await-in-loop
    await db.query(
      `UPDATE bulk_pages
       SET question_id = $1,
           status = CASE WHEN $2 THEN 'Needs Review' ELSE status END,
           error = CASE WHEN $2 THEN $3 ELSE error END
       WHERE id = $4`,
      [
        pageQuestion[i],
        uncertain,
        uncertain ? 'The question this page answers could not be determined confidently.' : null,
        pages[i].id,
      ]
    );
  }
  return { flagged: flaggedPages.length, flaggedPages };
}

/**
 * Match every group's roll number to an enrolled student and persist the
 * resulting submission + answers. Groups whose owner cannot be identified are
 * never auto-assigned: their pages are flagged `Needs Review` and an exception
 * is raised so staff can correct the roll number / grouping.
 *
 * Returns the counters plus the ids of the answers that should be AI-scored.
 */
async function resolveGroups({ job, file, groups }) {
  const questions = await questionsForJob(job.assessment_id);
  let studentsIdentified = 0;
  let needsReview = 0;
  const answerIds = [];
  // A file mapped to exactly one student (e.g. a per-student PDF) records that
  // student on `bulk_job_files`; a combined class PDF stays null because its
  // pages belong to several students.
  const identifiedStudentIds = [];

  /** Flag a group's pages for manual review and raise a matching exception. */
  async function flagForReview(group, { type, severity, problem, rollNo }) {
    needsReview += 1;
    const first = group.pages[0];
    await tx(async (db) => {
      await db.query(
        `UPDATE bulk_pages SET status = 'Needs Review', error = $1 WHERE id = ANY($2::uuid[])`,
        [problem.slice(0, 500), group.pages.map((p) => p.id)]
      );
      await raiseException(db, {
        jobId: job.id,
        fileId: file.id,
        fileName: file.original_name,
        page: first.pageNumber,
        type,
        severity,
        problem,
        detectedText: first.text.slice(0, 2000),
        rollNo: rollNo ?? null,
        confidence: Math.round(first.confidence * 100),
      });
    });
  }

  for (const group of groups) {
    if (!group.roll) {
      // eslint-disable-next-line no-await-in-loop
      await flagForReview(group, {
        type: 'Missing Roll Number',
        severity: 'high',
        problem: 'No roll number could be found on this page or the pages before it.',
      });
      continue;
    }

    // A roll that resumed after a different student's pages: two sheets may
    // share the roll number, or the page order is wrong. Never auto-assign.
    if (group.repeated) {
      // eslint-disable-next-line no-await-in-loop
      await flagForReview(group, {
        type: 'Student Identification Failed',
        severity: 'high',
        problem: `Roll "${group.roll}" appears again after pages of a different student — two answer sheets may share this roll number, or the pages are out of order.`,
        rollNo: group.roll,
      });
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const matches = await matchStudents([...group.rolls], job.assessment_id);

    if (matches.length === 0) {
      // eslint-disable-next-line no-await-in-loop
      await flagForReview(group, {
        type: 'Invalid Student ID',
        severity: 'medium',
        problem: `Detected "${group.roll}" but no enrolled student has this roll number.`,
        rollNo: group.roll,
      });
      continue;
    }

    if (matches.length > 1) {
      const rolls = matches.map((m) => m.roll_no).join(', ');
      // eslint-disable-next-line no-await-in-loop
      await flagForReview(group, {
        type: 'Student Identification Failed',
        severity: 'high',
        problem: `The page(s) matched more than one enrolled student (${rolls}). Assign the correct student manually.`,
        rollNo: group.roll,
      });
      continue;
    }

    const student = matches[0];

    // A second sheet for a student who already has grouped pages in this job
    // (e.g. an accidental duplicate upload) would silently merge into the same
    // submission, so it is surfaced for review instead.
    // eslint-disable-next-line no-await-in-loop
    const already = await one(
      `SELECT COUNT(*)::int AS n FROM bulk_pages
       WHERE job_id = $1 AND matched_student_id = $2 AND file_id <> $3`,
      [job.id, student.id, file.id]
    );
    if (already && already.n > 0) {
      // eslint-disable-next-line no-await-in-loop
      await flagForReview(group, {
        type: 'Student Identification Failed',
        severity: 'high',
        problem: `Roll "${student.roll_no}" was already grouped from another uploaded file in this job — possible duplicate upload. Resolve which sheet is correct.`,
        rollNo: student.roll_no,
      });
      continue;
    }

    studentsIdentified += 1;
    identifiedStudentIds.push(student.id);
    // eslint-disable-next-line no-await-in-loop
    const { submissionId, flaggedPages } = await tx(async (db) => {
      const subId = await ensureOfflineSubmission(db, job.assessment_id, student.id);
      for (const page of group.pages) {
        // eslint-disable-next-line no-await-in-loop
        await db.query(
          `UPDATE bulk_pages
           SET matched_student_id = $1, submission_id = $2, group_key = $3, status = 'Completed', error = NULL
           WHERE id = $4`,
          [student.id, subId, student.roll_no, page.id]
        );
      }
      const mapping = await applySheetToAnswers(db, subId, questions, group.pages);
      return { submissionId: subId, flaggedPages: mapping.flaggedPages };
    });

    // A page whose question could not be determined confidently is never
    // silently attached to a guess: it is surfaced so a teacher can correct the
    // mapping before the AI score is trusted. The page is already marked
    // 'Needs Review' by `applySheetToAnswers`.
    if (flaggedPages.length) {
      needsReview += flaggedPages.length;
      // eslint-disable-next-line no-await-in-loop
      await raiseException({ query }, {
        jobId: job.id,
        fileId: file.id,
        fileName: file.original_name,
        page: flaggedPages[0].pageNumber,
        type: 'Question Mapping Failed',
        severity: 'medium',
        problem: `The question answered on page(s) ${flaggedPages
          .map((p) => p.pageNumber)
          .join(', ')} could not be determined confidently for roll "${student.roll_no}" — confirm the question mapping.`,
        detectedText: flaggedPages[0].text?.slice(0, 2000) ?? '',
        rollNo: student.roll_no,
        confidence: Math.round((Number(flaggedPages[0].confidence) || 0) * 100),
      });
    }

    if (process.env.AI_AUTO_EVAL !== 'false' && questions.length) {
      // eslint-disable-next-line no-await-in-loop
      const answers = await many('SELECT id FROM answers WHERE submission_id = $1', [submissionId]);
      answerIds.push(...answers.map((a) => a.id));
    }
  }

  return {
    studentsIdentified,
    needsReview,
    answerIds,
    studentId: identifiedStudentIds.length === 1 ? identifiedStudentIds[0] : null,
  };
}

/** Score each answer with the shared AI engine; failures are non-fatal. */
async function scoreAnswers(answerIds) {
  for (const answerId of answerIds) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await runAiForAnswer(answerId);
    } catch {
      /* AI/OCR unavailable — leave the suggestion empty for the teacher. */
    }
  }
}

/**
 * Process one bulk job. Safe to call again: page rows are upserted and an
 * existing offline submission is reused, so a retry never duplicates data.
 */
export async function processBulkJob(jobId) {
  if (inFlightJobs.has(jobId)) {
    throw createError('This job is already being processed.', 'CONFLICT');
  }
  inFlightJobs.add(jobId);
  try {
    return await runBulkJob(jobId);
  } finally {
    inFlightJobs.delete(jobId);
  }
}

/**
 * The actual job runner. Split out from `processBulkJob` so the in-flight guard
 * always clears, even when a stage throws.
 */
async function runBulkJob(jobId) {
  const job = await one('SELECT id, assessment_id FROM bulk_jobs WHERE id = $1', [jobId]);
  if (!job) throw createError('Bulk job not found.', 'NOT_FOUND');

  // 'Processing' is included so a file left mid-flight by a crash/restart is
  // picked up again (see `resumeStuckJobs`); the in-flight guard above makes
  // sure this only ever runs once at a time per job in this process.
  const files = await many(
    `SELECT id, original_name, stored_path
     FROM bulk_job_files
     WHERE job_id = $1 AND status IN ('Pending'::bulk_file_status, 'Processing'::bulk_file_status, 'Failed'::bulk_file_status, 'Needs Review'::bulk_file_status)
     ORDER BY created_at`,
    [jobId]
  );

  await query("UPDATE bulk_jobs SET status = 'Processing'::bulk_job_status, ocr_status = 'in_progress' WHERE id = $1", [jobId]);

  let totalPages = 0;
  let processedPages = 0;
  let studentsIdentified = 0;
  let needsReview = 0;
  let failedPages = 0;
  let anyOcrFailure = false;

  for (const file of files) {
    try {
      // Signal that this file is mid-flight. If the process dies before the
      // final status is written, the row stays 'Processing' and the startup
      // recovery sweep resumes it instead of losing it.
      await query("UPDATE bulk_job_files SET status = 'Processing'::bulk_file_status WHERE id = $1", [file.id]);

      // Drop this file's still-open auto-raised exceptions before re-resolving
      // it. A re-run rebuilds every page and group from scratch, so an old
      // "Invalid Student ID"/"OCR Failure"/"Missing Roll Number" row that no
      // longer applies (e.g. the student has since been enrolled) must not
      // linger in the manual-review queue as a phantom issue. Exceptions the
      // staff already resolved are history and are left untouched.
      await query(
        'DELETE FROM bulk_exceptions WHERE job_id = $1 AND file_id = $2 AND resolved = FALSE',
        [job.id, file.id]
      );

      const result = await aiService.ocr(file.stored_path, file.original_name, file.id, PAGE_IMAGE_DIR);
      const pageTexts = Array.isArray(result.page_texts) && result.page_texts.length ? result.page_texts : [result.text ?? ''];
      const pageConfidences = result.page_confidences ?? [];
      const pageImages = result.page_images ?? [];

      const pages = pageTexts.map((text, index) => ({
        pageNumber: index + 1,
        text,
        confidence: Number(pageConfidences[index] ?? result.confidence ?? 0),
        imagePath: pageImages[index] ?? file.stored_path,
        rolls: extractRollCandidates(text),
      }));

      totalPages += pages.length;
      processedPages += pages.length;

      // Persist one row per page (upsert keeps reprocessing idempotent).
      const storedPages = [];
      for (const page of pages) {
        const row = await one(
          `INSERT INTO bulk_pages
             (job_id, file_id, page_number, image_path, ocr_text, ocr_confidence, detected_roll_no, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending')
           ON CONFLICT (file_id, page_number) DO UPDATE SET
             image_path = EXCLUDED.image_path,
             ocr_text = EXCLUDED.ocr_text,
             ocr_confidence = EXCLUDED.ocr_confidence,
             detected_roll_no = EXCLUDED.detected_roll_no,
             status = 'Pending',
             error = NULL,
             updated_at = NOW()
           RETURNING id`,
          [job.id, file.id, page.pageNumber, page.imagePath, page.text, page.confidence, page.rolls[0] ?? null]
        );
        storedPages.push({ ...page, id: row.id });
      }

      const groups = groupPages(storedPages);
      const resolved = await resolveGroups({ job, file, groups });
      studentsIdentified += resolved.studentsIdentified;
      needsReview += resolved.needsReview;

      await query(
        `UPDATE bulk_job_files
         SET status = $1::bulk_file_status, page_count = $2, group_count = $3,
             detected_roll_no = COALESCE(detected_roll_no, $4),
             student_id = COALESCE($5, student_id),
             error = NULL, retry_count = retry_count + 1
         WHERE id = $6`,
        [
          resolved.needsReview > 0 ? 'Needs Review' : 'Completed',
          pages.length,
          groups.length,
          groups[0]?.roll ?? null,
          resolved.studentId,
          file.id,
        ]
      );

      await scoreAnswers(resolved.answerIds);
    } catch (err) {
      anyOcrFailure = true;
      failedPages += 1;
      // A corrupted / password-protected PDF is a file problem the uploader can
      // fix, so it is recorded as a Processing Failure with the exact reason —
      // not a vague OCR failure. The original file is left on disk untouched.
      const isPdfIssue = err.code === 'PDF_PASSWORD_PROTECTED' || err.code === 'PDF_CORRUPTED';
      const problem = isPdfIssue
        ? err.message
        : err.code === 'AI_UNAVAILABLE'
          ? 'The AI/OCR service was unavailable.'
          : err.message;
      // eslint-disable-next-line no-await-in-loop
      await tx(async (db) => {
        await db.query(
          `UPDATE bulk_job_files SET status = 'Failed'::bulk_file_status, error = $1, retry_count = retry_count + 1 WHERE id = $2`,
          [problem, file.id]
        );
        await raiseException(db, {
          jobId: job.id,
          fileId: file.id,
          fileName: file.original_name,
          page: 0,
          type: isPdfIssue ? 'Processing Failure' : 'OCR Failure',
          severity: 'high',
          problem,
          detectedText: '',
          confidence: 0,
        });
      });
    }
  }

  const jobFailed = anyOcrFailure && processedPages === 0;
  // Derive the job-level counters from what is actually stored rather than from
  // this run's local tallies. A resumed job only re-processes the files that
  // were interrupted, so summing this run alone would drop the pages, students
  // and exceptions recorded by the files that finished before the restart.
  await query(
    `UPDATE bulk_jobs j
     SET status = $1::bulk_job_status,
         ocr_status = $2,
         total_pages = (SELECT COUNT(*) FROM bulk_pages p WHERE p.job_id = j.id),
         processed_pages = (SELECT COUNT(*) FROM bulk_pages p WHERE p.job_id = j.id AND p.status <> 'Pending'),
         students_identified = (SELECT COUNT(DISTINCT p.matched_student_id) FROM bulk_pages p
                                 WHERE p.job_id = j.id AND p.matched_student_id IS NOT NULL),
         needs_review = (SELECT COUNT(*) FROM bulk_pages p WHERE p.job_id = j.id AND p.status = 'Needs Review'),
         failed_pages = (SELECT COUNT(*) FROM bulk_job_files f WHERE f.job_id = j.id AND f.status = 'Failed')
     WHERE j.id = $3`,
    [jobFailed ? 'Failed' : 'Completed', anyOcrFailure ? 'partial' : 'done', job.id]
  );

  return { jobId: job.id, totalPages, processedPages, studentsIdentified, needsReview, failedPages };
}

/**
 * Resume jobs that were interrupted by a crash or an application restart.
 *
 * A job left in `Processing` with a file still in `Pending`/`Processing` was
 * never finished (the runner is in-process and fire-and-forget, so an abrupt
 * stop leaves no trace beyond the row statuses). Re-running it is safe: page
 * rows are upserted and existing submissions are reused, so nothing is
 * duplicated. Called once on server start; each job is best-effort so one bad
 * job can never block the others.
 */
export async function resumeStuckJobs() {
  if (process.env.AI_AUTO_OCR === 'false') return { resumed: 0 };

  const stuck = await many(
    `SELECT j.id
     FROM bulk_jobs j
     WHERE j.status = 'Processing'::bulk_job_status
       AND EXISTS (
         SELECT 1 FROM bulk_job_files f
         WHERE f.job_id = j.id
           AND f.status IN ('Pending'::bulk_file_status, 'Processing'::bulk_file_status)
       )
     ORDER BY j.created_at`
  );

  let resumed = 0;
  for (const job of stuck) {
    if (inFlightJobs.has(job.id)) continue;
    try {
      // eslint-disable-next-line no-await-in-loop
      await processBulkJob(job.id);
      resumed += 1;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn(`[bulk] Could not resume job ${job.id}: ${err.message}`);
    }
  }
  return { resumed, candidates: stuck.length };
}

/** Rebuild page objects (for grouping) from the stored `bulk_pages` rows. */
async function pagesFromDb(jobId) {
  const rows = await many(
    `SELECT id, file_id, page_number, ocr_text, ocr_confidence
     FROM bulk_pages
     WHERE job_id = $1
     ORDER BY file_id, page_number`,
    [jobId]
  );
  return rows.map((r) => ({
    id: r.id,
    fileId: r.file_id,
    pageNumber: r.page_number,
    text: r.ocr_text ?? '',
    confidence: Number(r.ocr_confidence) || 0,
    rolls: extractRollCandidates(r.ocr_text),
  }));
}

/**
 * Re-derive student-wise grouping from the stored page OCR (no re-OCR).
 *
 * Used after staff correct a roll number: the corrected text changes which
 * student the page belongs to, so grouping, submissions and AI scoring are
 * rebuilt from the already-stored pages.
 */
export async function regroupJob(jobId) {
  const job = await one('SELECT id, assessment_id FROM bulk_jobs WHERE id = $1', [jobId]);
  if (!job) throw createError('Bulk job not found.', 'NOT_FOUND');

  const files = await many(
    'SELECT id, original_name FROM bulk_job_files WHERE job_id = $1 ORDER BY created_at',
    [jobId]
  );
  const pages = await pagesFromDb(jobId);

  let studentsIdentified = 0;
  let needsReview = 0;
  const answerIds = [];

  await query('DELETE FROM bulk_exceptions WHERE job_id = $1 AND resolved = FALSE AND type IN ($2, $3)', [
    jobId,
    'Missing Roll Number',
    'Invalid Student ID',
  ]);

  for (const file of files) {
    const filePages = pages.filter((p) => p.fileId === file.id);
    if (!filePages.length) continue;
    const groups = groupPages(filePages);
    // eslint-disable-next-line no-await-in-loop
    const resolved = await resolveGroups({ job, file, groups });
    studentsIdentified += resolved.studentsIdentified;
    needsReview += resolved.needsReview;
    answerIds.push(...resolved.answerIds);
    // eslint-disable-next-line no-await-in-loop
    await query(
      `UPDATE bulk_job_files
       SET status = $1::bulk_file_status, page_count = $2, group_count = $3,
           student_id = COALESCE($4, student_id)
       WHERE id = $5`,
      [resolved.needsReview > 0 ? 'Needs Review' : 'Completed', filePages.length, groups.length, resolved.studentId, file.id]
    );
  }

  await query(
    `UPDATE bulk_jobs SET students_identified = $1, needs_review = $2 WHERE id = $3`,
    [studentsIdentified, needsReview, jobId]
  );

  await scoreAnswers(answerIds);
  return { jobId, studentsIdentified, needsReview };
}

/**
 * Manually assign a set of pages to a student (the staff-correction path).
 *
 * The chosen pages are linked to `studentId`, then the answers of that
 * submission are rebuilt from every page now belonging to it, so corrections
 * merge instead of overwriting. AI scoring is re-run best-effort.
 */
export async function assignPagesToStudent({ jobId, pageIds, studentId }) {
  const job = await one('SELECT id, assessment_id FROM bulk_jobs WHERE id = $1', [jobId]);
  if (!job) throw createError('Bulk job not found.', 'NOT_FOUND');

  const student = await one(
    `SELECT st.id, st.roll_no, u.name
     FROM students st JOIN users u ON u.id = st.user_id
     WHERE st.id = $1`,
    [studentId]
  );
  if (!student) throw createError('The selected student does not exist.', 'VALIDATION_ERROR');

  const pages = await many(
    'SELECT id FROM bulk_pages WHERE job_id = $1 AND id = ANY($2::uuid[]) ORDER BY page_number',
    [jobId, pageIds]
  );
  if (!pages.length) throw createError('None of the selected pages belong to this job.', 'VALIDATION_ERROR');

  const questions = await questionsForJob(job.assessment_id);

  const submissionId = await tx(async (db) => {
    const subId = await ensureOfflineSubmission(db, job.assessment_id, student.id);
    for (const page of pages) {
      // eslint-disable-next-line no-await-in-loop
      await db.query(
        `UPDATE bulk_pages
         SET matched_student_id = $1, submission_id = $2, group_key = $3, detected_roll_no = $3,
             status = 'Completed', error = NULL
         WHERE id = $4`,
        [student.id, subId, student.roll_no, page.id]
      );
    }
    const allPages = await db.many(
      `SELECT page_number, ocr_text, ocr_confidence FROM bulk_pages
       WHERE submission_id = $1 ORDER BY page_number`,
      [subId]
    );
    await applySheetToAnswers(
      db,
      subId,
      questions,
      allPages.map((p) => ({ text: p.ocr_text, confidence: Number(p.ocr_confidence) }))
    );
    return subId;
  });

  const answerIds = (await many('SELECT id FROM answers WHERE submission_id = $1', [submissionId])).map((a) => a.id);
  if (process.env.AI_AUTO_EVAL !== 'false') await scoreAnswers(answerIds);

  // Close any open identification exceptions that pointed at these pages.
  await query(
    `UPDATE bulk_exceptions SET resolved = TRUE, resolution = $1, resolved_at = NOW()
     WHERE job_id = $2 AND resolved = FALSE AND type IN ('Missing Roll Number', 'Invalid Student ID')`,
    [`Assigned manually to ${student.roll_no} \u00b7 ${student.name}`, jobId]
  );

  return { submissionId, studentId: student.id, rollNo: student.roll_no, pagesAssigned: pages.length };
}
