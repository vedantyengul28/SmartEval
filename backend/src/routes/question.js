import { Router } from 'express';
import { many, one, tx } from '../config/db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { looseLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';
import {
  QUESTION_COLUMNS,
  insertQuestion,
  replaceRubricAndTests,
  questionWritePayload,
  rubricMarksError,
  teacherQuestionView,
} from '../utils/questionView.js';

const router = Router();
router.use(authenticate, looseLimiter);

const QUESTION_WITH_ASSESSMENT = `
  ${QUESTION_COLUMNS},
  a.title AS assessment_title,
  a.subject AS assessment_subject`;

function questionBankView(row) {
  return {
    ...teacherQuestionView(row),
    assessmentTitle: row.assessment_title,
    subject: row.assessment_subject,
  };
}

/** Confirm the signed-in teacher owns the assessment a question belongs to. */
async function loadOwnedQuestion(questionId, teacherId) {
  return one(
    `SELECT q.id, q.assessment_id, q.max_marks, a.teacher_id
     FROM questions q
     JOIN assessments a ON a.id = q.assessment_id
     WHERE q.id = $1`,
    [questionId]
  ).then((row) => (row && row.teacher_id === teacherId ? row : null));
}

/** GET /api/questions — the teacher's question bank */
router.get('/', requireRole('teacher'), async (req, res, next) => {
  try {
    const { search = '', type = 'All' } = req.query;
    const q = `%${String(search).trim().toLowerCase()}%`;

    const rows = await many(
      `SELECT ${QUESTION_WITH_ASSESSMENT}
       FROM questions q
       JOIN assessments a ON a.id = q.assessment_id
       WHERE a.teacher_id = $1
         AND ($2 = 'All' OR q.type::text = $2)
         AND ($3 = '%%' OR LOWER(q.text) LIKE $3 OR LOWER(a.title) LIKE $3)
       ORDER BY a.updated_at DESC, q.number`,
      [req.user.id, type, q]
    );

    res.json(createSuccess(rows.map(questionBankView)));
  } catch (err) {
    next(err);
  }
});

/** GET /api/questions/:id — one question with its model answer and rubric */
router.get('/:id', requireRole('teacher'), async (req, res, next) => {
  try {
    const row = await one(
      `SELECT ${QUESTION_WITH_ASSESSMENT}
       FROM questions q
       JOIN assessments a ON a.id = q.assessment_id
       WHERE q.id = $1 AND a.teacher_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!row) return next(createError('Question not found.', 'NOT_FOUND'));

    res.json(createSuccess(questionBankView(row)));
  } catch (err) {
    next(err);
  }
});

/** POST /api/questions — add a question to one of the teacher's assessments */
router.post('/', requireRole('teacher'), validate(schemas.question.create), async (req, res, next) => {
  try {
    const { assessmentId, number, ...body } = req.body;

    const assessment = await one(
      'SELECT id, title FROM assessments WHERE id = $1 AND teacher_id = $2',
      [assessmentId, req.user.id]
    );
    if (!assessment) return next(createError('Assessment not found.', 'NOT_FOUND'));

    const rubricError = rubricMarksError(body.rubric, body.maxMarks);
    if (rubricError) return next(createError(rubricError, 'VALIDATION_ERROR'));

    const questionId = await tx(async (db) => {
      let displayNumber = number;
      if (!displayNumber) {
        const nextNumber = await db.one(
          'SELECT COALESCE(MAX(number), 0) + 1 AS next FROM questions WHERE assessment_id = $1',
          [assessmentId]
        );
        displayNumber = Number(nextNumber.next);
      }
      const id = await insertQuestion(db, assessmentId, displayNumber, body);
      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ('edit'::activity_type, $1, $2, $3)`,
        ['Question added', `${assessment.title} · Q${displayNumber}`, req.user.id]
      );
      return id;
    });

    const row = await one(
      `SELECT ${QUESTION_WITH_ASSESSMENT}
       FROM questions q JOIN assessments a ON a.id = q.assessment_id
       WHERE q.id = $1`,
      [questionId]
    );
    res.status(201).json(createSuccess(questionBankView(row), 'Question added.'));
  } catch (err) {
    if (err.code === '23505') {
      return next(createError('This assessment already has a question with that number.', 'DUPLICATE'));
    }
    next(err);
  }
});

/** PUT /api/questions/:id — edit a question (owner only) */
router.put('/:id', requireRole('teacher'), validate(schemas.question.update), async (req, res, next) => {
  try {
    const owned = await loadOwnedQuestion(req.params.id, req.user.id);
    if (!owned) return next(createError('Question not found.', 'NOT_FOUND'));

    const body = req.body;
    const maxMarks = body.maxMarks ?? Number(owned.max_marks);
    const rubricError = rubricMarksError(body.rubric, maxMarks);
    if (rubricError) return next(createError(rubricError, 'VALIDATION_ERROR'));

    await tx(async (db) => {
      await db.query(
        `UPDATE questions SET
           text = COALESCE($1, text),
           type = COALESCE($2::question_type, type),
           max_marks = COALESCE($3, max_marks),
           model_answer = COALESCE($4, model_answer),
           expected_concepts = COALESCE($5::text[], expected_concepts),
           keywords = COALESCE($6::text[], keywords),
           language = COALESCE($7, language),
           starter_code = COALESCE($8, starter_code)
         WHERE id = $9`,
        [
          body.text ?? null,
          body.type ?? null,
          body.maxMarks ?? null,
          body.modelAnswer ?? null,
          body.expectedConcepts ?? null,
          body.keywords ?? null,
          body.language ?? null,
          body.starterCode ?? null,
          owned.id,
        ]
      );

      if (body.rubric || body.testCases) {
        const current = await db.one(
          `SELECT ${QUESTION_COLUMNS} FROM questions q WHERE q.id = $1`,
          [owned.id]
        );
        const merged = questionWritePayload({
          ...teacherQuestionView(current),
          ...body,
          rubric: body.rubric ?? teacherQuestionView(current).rubric,
          testCases: body.testCases ?? teacherQuestionView(current).testCases,
        });
        await replaceRubricAndTests(db, owned.id, merged);
      }
    });

    const row = await one(
      `SELECT ${QUESTION_WITH_ASSESSMENT}
       FROM questions q JOIN assessments a ON a.id = q.assessment_id
       WHERE q.id = $1`,
      [owned.id]
    );
    res.json(createSuccess(questionBankView(row), 'Question updated.'));
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/questions/:id — remove a question that has no student answers yet */
router.delete('/:id', requireRole('teacher'), async (req, res, next) => {
  try {
    const owned = await loadOwnedQuestion(req.params.id, req.user.id);
    if (!owned) return next(createError('Question not found.', 'NOT_FOUND'));

    const answered = await one('SELECT 1 FROM answers WHERE question_id = $1 LIMIT 1', [owned.id]);
    if (answered) {
      return next(
        createError('This question already has student answers and cannot be deleted.', 'CONFLICT')
      );
    }

    await tx(async (db) => {
      await db.query('DELETE FROM questions WHERE id = $1', [owned.id]);
      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by)
         VALUES ('edit'::activity_type, $1, $2, $3)`,
        ['Question removed', `Removed question from assessment`, req.user.id]
      );
    });

    res.json(createSuccess(null, 'Question deleted.'));
  } catch (err) {
    next(err);
  }
});

export default router;
