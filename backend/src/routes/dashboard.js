import { Router } from 'express';
import { many, one, query } from '../config/db.js';
import { authenticate, loadStudent, requireRole } from '../middleware/auth.js';
import { looseLimiter } from '../middleware/rateLimit.js';
import { createSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, looseLimiter);

/* ---------- NOTIFICATIONS ---------- */

router.get('/notifications', async (req, res, next) => {
  try {
    const rows = await many(
      `SELECT id, audience, title, description, type, href, read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      audience: r.audience ?? req.user.role,
      title: r.title,
      description: r.description,
      type: r.type,
      createdAt: r.created_at.toISOString(),
      read: Boolean(r.read),
      href: r.href ?? undefined,
    }))));
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read-all', async (req, res, next) => {
  try {
    await query('UPDATE notifications SET read = TRUE WHERE user_id = $1 AND read = FALSE', [req.user.id]);
    res.json(createSuccess({ ok: true }));
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const r = await one(
      `UPDATE notifications SET read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (!r) return res.status(404).json(createSuccess(null, 'Notification not found.'));
    res.json(createSuccess({ ok: true }));
  } catch (err) {
    next(err);
  }
});

/* ---------- TEACHER DASHBOARD ---------- */

router.get('/dashboard/teacher/stats', requireRole('teacher'), async (req, res, next) => {
  try {
    const stats = await one(
      `SELECT
         (SELECT COUNT(*) FROM assessments a
          WHERE a.teacher_id = $1 AND a.status IN ('Active','Processing'))::int AS active_assessments,
         (SELECT COUNT(*) FROM submissions s
           JOIN assessments a ON a.id = s.assessment_id
           WHERE a.teacher_id = $1
             AND s.status IN ('AI Evaluated','Needs Review','Processing','Submitted'))::int AS pending_evaluations,
         (SELECT COUNT(*) FROM submissions s
           JOIN assessments a ON a.id = s.assessment_id
           JOIN answers an ON an.submission_id = s.id
           JOIN ai_evaluations ae ON ae.answer_id = an.id
           WHERE a.teacher_id = $1)::int AS ai_evaluated,
         (SELECT COUNT(*) FROM submissions s
           JOIN assessments a ON a.id = s.assessment_id
           WHERE a.teacher_id = $1 AND s.status IN ('Approved','Published'))::int AS approved_results`,
      [req.user.id]
    );
    res.json(createSuccess({
      activeAssessments: Number(stats.active_assessments),
      activeTrend: '+0',
      pendingEvaluations: Number(stats.pending_evaluations),
      pendingTrend: '+0',
      aiEvaluated: Number(stats.ai_evaluated),
      aiTrend: '+0',
      approvedResults: Number(stats.approved_results),
      approvedTrend: '+0',
    }));
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard/teacher/activity', requireRole('teacher'), async (_req, res, next) => {
  try {
    const rows = await many(
      `SELECT id, type, title, detail, created_at
       FROM activity_log
       ORDER BY created_at DESC
       LIMIT 6`
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      detail: r.detail,
      createdAt: r.created_at.toISOString(),
    }))));
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard/teacher/activity-chart', requireRole('teacher'), async (_req, res, next) => {
  try {
    const days = 14;
    const arr = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(d.getDate() + 1);
      const row = await one(
        `SELECT
           (SELECT COUNT(*) FROM answers an
             JOIN ai_evaluations ae ON ae.answer_id = an.id
             WHERE ae.evaluated_at >= $1 AND ae.evaluated_at < $2)::int AS ai,
           (SELECT COUNT(*) FROM teacher_reviews tr
             WHERE tr.reviewed_at >= $1 AND tr.reviewed_at < $2)::int AS reviewed,
           (SELECT COUNT(*) FROM submissions s
             WHERE s.status IN ('Approved','Published')
               AND s.updated_at >= $1 AND s.updated_at < $2)::int AS approved`,
        [d, next]
      );
      arr.push({
        date: d.toISOString().slice(0, 10),
        aiEvaluated: Number(row.ai),
        teacherReviewed: Number(row.reviewed),
        approved: Number(row.approved),
      });
    }
    res.json(createSuccess(arr));
  } catch (err) {
    next(err);
  }
});

/* ---------- GLOBAL SEARCH ---------- */

router.get('/search', async (req, res, next) => {
  try {
    const q = `%${String(req.query.q ?? '').trim().toLowerCase()}%`;
    if (q === '%%') return res.json(createSuccess([]));

    if (req.user.role === 'student') {
      const rows = await many(
        `SELECT
           a.id, 'Assessment'::text AS category,
           a.title, (a.subject || ' · ' || ae.status) AS subtitle
         FROM assessments a
         JOIN assessment_enrollments e ON e.assessment_id = a.id
         JOIN students st ON st.id = e.student_id
         LEFT JOIN LATERAL (
           SELECT s.status FROM submissions s
           WHERE s.assessment_id = a.id AND s.student_id = st.id
           ORDER BY s.attempt_number DESC LIMIT 1
         ) ae ON TRUE
         WHERE st.user_id = $1
           AND (LOWER(a.title) LIKE $2 OR LOWER(a.subject) LIKE $2)
         LIMIT 12`,
        [req.user.id, q]
      );
      return res.json(createSuccess(rows.map((r) => ({
        id: r.id, category: r.category, title: r.title, subtitle: r.subtitle,
        href: `/student/assessment/${r.id}`,
      }))));
    }

    const students = await many(
      `SELECT u.id, 'Student'::text AS category, u.name AS title,
              (st.roll_no || ' · ' || st.division) AS subtitle
       FROM students st JOIN users u ON u.id = st.user_id
       WHERE LOWER(u.name) LIKE $1 OR st.roll_no LIKE $1
       LIMIT 5`, [q]);
    const assessments = await many(
      `SELECT id, 'Assessment'::text AS category, title,
              (subject || ' · ' || status) AS subtitle
       FROM assessments WHERE teacher_id = $1
         AND (LOWER(title) LIKE $2 OR LOWER(subject) LIKE $2)
       LIMIT 5`, [req.user.id, q]);
    const questions = await many(
      `SELECT q.id, 'Question'::text AS category, q.text AS title,
              ('Q' || q.number || ' · ' || q.max_marks || ' marks') AS subtitle
       FROM questions q JOIN assessments a ON a.id = q.assessment_id
       WHERE a.teacher_id = $1 AND LOWER(q.text) LIKE $2
       LIMIT 5`, [req.user.id, q]);

    const all = [
      ...students.map((r) => ({ ...r, href: `/teacher/submissions?q=${encodeURIComponent(r.title)}` })),
      ...assessments.map((r) => ({ ...r, href: `/teacher/assessments/${r.id}` })),
      ...questions.map((r) => ({ ...r, href: `/teacher/questions/${r.id}` })),
    ].slice(0, 12);

    res.json(createSuccess(all));
  } catch (err) {
    next(err);
  }
});

/* ---------- STUDENTS ROSTER (teacher) ---------- */

router.get('/students', requireRole('teacher'), async (req, res, next) => {
  try {
    const q = `%${String(req.query.search ?? '').trim().toLowerCase()}%`;
    const rows = await many(
      `SELECT
         st.id, u.name, st.roll_no, u.email, st.division, st.program,
         (SELECT COUNT(*) FROM submissions s WHERE s.student_id = st.id)::int AS submissions,
         (SELECT COUNT(*) FROM submissions s
           WHERE s.student_id = st.id AND s.status = 'Needs Review')::int AS pending_reviews,
         COALESCE((
           SELECT AVG(final) FROM (
             SELECT COALESCE(SUM(tr.final_marks) * 100.0 / NULLIF(a.total_marks, 0), 0) AS final
             FROM submissions s2
             JOIN assessments a ON a.id = s2.assessment_id
             JOIN answers an ON an.submission_id = s2.id
             LEFT JOIN teacher_reviews tr ON tr.answer_id = an.id
             WHERE s2.student_id = st.id AND s2.status IN ('Approved','Published')
             GROUP BY s2.id, a.total_marks
           ) _scores
         ), 0) AS average_score
       FROM students st JOIN users u ON u.id = st.user_id
       WHERE $1 = '%%' OR LOWER(u.name) LIKE $1 OR st.roll_no LIKE $1
       ORDER BY st.roll_no
       LIMIT 100`,
      [q]
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      name: r.name,
      rollNo: r.roll_no,
      email: r.email,
      division: r.division,
      program: r.program,
      averageScore: Math.round(Number(r.average_score ?? 0)),
      submissions: Number(r.submissions),
      pendingReviews: Number(r.pending_reviews),
    }))));
  } catch (err) {
    next(err);
  }
});

/* ---------- HEALTH ---------- */

router.get('/health', async (_req, res, next) => {
  try {
    const db = await one('SELECT 1 AS ok');
    res.json(createSuccess({
      status: 'ok',
      time: new Date().toISOString(),
      db: Boolean(db?.ok),
      env: process.env.NODE_ENV ?? 'development',
    }));
  } catch (err) {
    next(err);
  }
});

/* ---------- SUBJECTS ---------- */

router.get('/subjects', async (_req, res, next) => {
  try {
    const rows = await many('SELECT DISTINCT subject FROM assessments WHERE subject IS NOT NULL ORDER BY subject');
    res.json(createSuccess(rows.map((r) => r.subject)));
  } catch (err) {
    next(err);
  }
});

export default router;
