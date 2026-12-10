import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { many, one, tx } from '../config/db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess } from '../utils/response.js';

/**
 * Administration module (role `admin` only).
 *
 * Admins manage the accounts of every role, the subjects catalogue and see a
 * system overview. This router is mounted under `/api/admin` and every route is
 * gated by `requireRole('admin')` in the backend — never by frontend checks.
 */
const router = Router();

router.use(authenticate, mediumLimiter, requireRole('admin'));

function mapUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    title: row.title ?? undefined,
    department: row.department ?? undefined,
    isActive: row.is_active,
    isApproved: row.is_approved,
    rollNo: row.roll_no ?? undefined,
    program: row.program ?? undefined,
    division: row.division ?? undefined,
    createdAt: row.created_at.toISOString(),
  };
}

/** GET /api/admin/overview — platform-wide counters. */
router.get('/overview', async (_req, res, next) => {
  try {
    const row = await one(
      `SELECT
         (SELECT COUNT(*)::int FROM users) AS users,
         (SELECT COUNT(*)::int FROM users WHERE role = 'teacher') AS teachers,
         (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS students,
         (SELECT COUNT(*)::int FROM users WHERE role = 'staff') AS staff,
         (SELECT COUNT(*)::int FROM users WHERE role = 'admin') AS admins,
         (SELECT COUNT(*)::int FROM subjects) AS subjects,
         (SELECT COUNT(*)::int FROM assessments) AS assessments,
         (SELECT COUNT(*)::int FROM submissions) AS submissions,
         (SELECT COUNT(*)::int FROM bulk_jobs) AS bulk_jobs`
    );
    res.json(createSuccess({
      users: row.users,
      byRole: { teacher: row.teachers, student: row.students, staff: row.staff, admin: row.admins },
      subjects: row.subjects,
      assessments: row.assessments,
      submissions: row.submissions,
      bulkJobs: row.bulk_jobs,
    }));
  } catch (err) {
    next(err);
  }
});

/** GET /api/admin/users — list accounts, optionally filtered by role/search. */
router.get('/users', async (req, res, next) => {
  try {
    const role = typeof req.query.role === 'string' && req.query.role !== 'All' ? req.query.role : null;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const rows = await many(
      `SELECT u.*, st.roll_no, st.program, st.division
       FROM users u
       LEFT JOIN students st ON st.user_id = u.id
       WHERE ($1::user_role IS NULL OR u.role = $1::user_role)
         AND ($2 = '' OR u.name ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')
       ORDER BY u.created_at DESC
       LIMIT 500`,
      [role, search]
    );
    res.json(createSuccess(rows.map(mapUser)));
  } catch (err) {
    next(err);
  }
});

/** POST /api/admin/users — create an account of any role. */
router.post('/users', validate(schemas.admin.createUser), async (req, res, next) => {
  try {
    const { name, email, password, role, rollNo, program, division, title, department } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await one('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing) return next(createError('An account with this email already exists.', 'DUPLICATE'));

    const passwordHash = await bcrypt.hash(password, 12);

    const created = await tx(async (db) => {
      const user = await db.one(
        `INSERT INTO users (name, email, password_hash, role, title, department, is_approved, is_active)
         VALUES ($1, $2, $3, $4::user_role, $5, $6, TRUE, TRUE)
         RETURNING *`,
        [name.trim(), normalizedEmail, passwordHash, role, title ?? null, department ?? null]
      );

      let extra = null;
      if (role === 'student') {
        const roll = rollNo?.trim() || `STU-${Math.floor(Math.random() * 900000) + 100000}`;
        const dup = await db.one('SELECT id FROM students WHERE roll_no = $1', [roll]);
        if (dup) return null;
        extra = await db.one(
          `INSERT INTO students (user_id, roll_no, program, division)
           VALUES ($1, $2, $3, $4)
           RETURNING roll_no, program, division`,
          [user.id, roll, program?.trim() || 'B.E. Computer Engineering', division?.trim() || 'TE-A']
        );
      }
      return { ...user, ...(extra ?? {}) };
    });

    if (created === null) {
      return next(createError('Roll number already in use. Use a unique identifier.', 'DUPLICATE'));
    }
    res.status(201).json(createSuccess(mapUser(created), 'Account created.'));
  } catch (err) {
    if (err.code === '23505') return next(createError('That value is already in use.', 'DUPLICATE'));
    next(err);
  }
});

/** PUT /api/admin/users/:id — update role / status / profile. */
router.put('/users/:id', validate(schemas.admin.updateUser), async (req, res, next) => {
  try {
    const { name, role, title, department, isActive, isApproved } = req.body;
    if (req.params.id === req.user.id && role && role !== 'admin') {
      return next(createError('You cannot change your own admin role.', 'FORBIDDEN'));
    }

    const updated = await tx(async (db) => {
      const row = await db.one(
        `UPDATE users SET
           name = COALESCE($1, name),
           role = COALESCE($2::user_role, role),
           title = COALESCE($3, title),
           department = COALESCE($4, department),
           is_active = COALESCE($5, is_active),
           is_approved = COALESCE($6, is_approved),
           updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [name ?? null, role ?? null, title ?? null, department ?? null, isActive ?? null, isApproved ?? null, req.params.id]
      );
      if (!row) return null;
      const stu = await db.one('SELECT roll_no, program, division FROM students WHERE user_id = $1', [row.id]);
      return { ...row, ...(stu ?? {}) };
    });

    if (!updated) return next(createError('User not found.', 'NOT_FOUND'));
    res.json(createSuccess(mapUser(updated), 'User updated.'));
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/admin/users/:id — deactivate an account (soft, preserves data). */
router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return next(createError('You cannot deactivate your own account.', 'FORBIDDEN'));
    }
    const row = await one(
      `UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING id`,
      [req.params.id]
    );
    if (!row) return next(createError('User not found.', 'NOT_FOUND'));
    res.json(createSuccess({ id: row.id }, 'Account deactivated.'));
  } catch (err) {
    next(err);
  }
});

/** GET /api/admin/subjects — subjects catalogue. */
router.get('/subjects', async (_req, res, next) => {
  try {
    const rows = await many(
      `SELECT s.*, (SELECT COUNT(*)::int FROM assessments a WHERE a.subject = s.name) AS assessment_count
       FROM subjects s ORDER BY s.name`
    );
    res.json(createSuccess(rows.map((r) => ({
      id: r.id,
      name: r.name,
      code: r.code,
      department: r.department,
      assessmentCount: r.assessment_count,
    }))));
  } catch (err) {
    next(err);
  }
});

/** POST /api/admin/subjects — add a subject. */
router.post('/subjects', validate(schemas.admin.subject), async (req, res, next) => {
  try {
    const { name, code, department } = req.body;
    const created = await one(
      `INSERT INTO subjects (name, code, department) VALUES ($1, $2, $3) RETURNING *`,
      [name.trim(), code ?? '', department ?? '']
    );
    res.status(201).json(createSuccess({ id: created.id, name: created.name, code: created.code, department: created.department }, 'Subject added.'));
  } catch (err) {
    if (err.code === '23505') return next(createError('A subject with this name already exists.', 'DUPLICATE'));
    next(err);
  }
});

/** PUT /api/admin/subjects/:id — edit a subject. */
router.put('/subjects/:id', validate(schemas.admin.updateSubject), async (req, res, next) => {
  try {
    const { name, code, department } = req.body;
    const updated = await one(
      `UPDATE subjects SET
         name = COALESCE($1, name),
         code = COALESCE($2, code),
         department = COALESCE($3, department),
         updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name ?? null, code ?? null, department ?? null, req.params.id]
    );
    if (!updated) return next(createError('Subject not found.', 'NOT_FOUND'));
    res.json(createSuccess({ id: updated.id, name: updated.name, code: updated.code, department: updated.department }, 'Subject updated.'));
  } catch (err) {
    if (err.code === '23505') return next(createError('A subject with this name already exists.', 'DUPLICATE'));
    next(err);
  }
});

/** DELETE /api/admin/subjects/:id — remove a subject. */
router.delete('/subjects/:id', async (req, res, next) => {
  try {
    const row = await one('DELETE FROM subjects WHERE id = $1 RETURNING id', [req.params.id]);
    if (!row) return next(createError('Subject not found.', 'NOT_FOUND'));
    res.json(createSuccess({ id: row.id }, 'Subject removed.'));
  } catch (err) {
    next(err);
  }
});

export default router;
