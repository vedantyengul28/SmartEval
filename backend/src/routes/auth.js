import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { one, tx } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { strictLimiter, mediumLimiter } from '../middleware/rateLimit.js';
import { createError, createSuccess, initialsOf, toCamel } from '../utils/response.js';

const router = Router();

function signToken(userId) {
  return jwt.sign({ sub: userId }, env.JWT.secret, { expiresIn: env.JWT.expiresIn });
}

function safeUser(userRow, extra = {}) {
  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    initials: initialsOf(userRow.name),
    title: userRow.title ?? undefined,
    department: userRow.department ?? undefined,
    rollNo: extra.rollNo ?? undefined,
    program: extra.program ?? undefined,
    division: extra.division ?? undefined,
  };
}

function emailKey(email) {
  return email.trim().toLowerCase();
}

/** POST /api/auth/register */
router.post('/register', strictLimiter, validate(schemas.auth.register), async (req, res, next) => {
  try {
    const { name, email, password, role, rollNo, program, division } = req.body;
    const normalizedEmail = emailKey(email);

    const existing = await one('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing) return next(createError('An account with this email already exists.', 'DUPLICATE'));

    const passwordHash = await bcrypt.hash(password, 12);

    const created = await tx(async (db) => {
      const user = await db.one(
        `INSERT INTO users (name, email, password_hash, role, is_approved)
         VALUES ($1, $2, $3, $4::user_role, TRUE)
         RETURNING id, name, email, role, title, department, is_approved, is_active`,
        [name.trim(), normalizedEmail, passwordHash, role]
      );

      const extra = {};
      if (role === 'student') {
        const defaultRoll = rollNo?.trim() || `STU-${Math.floor(Math.random() * 900000) + 100000}`;
        const dup = await db.one('SELECT id FROM students WHERE roll_no = $1', [defaultRoll]);
        if (dup) return null;
        const stu = await db.one(
          `INSERT INTO students (user_id, roll_no, program, division)
           VALUES ($1, $2, $3, $4)
           RETURNING id, roll_no, program, division`,
          [user.id, defaultRoll, program?.trim() ?? 'B.E. Computer Engineering', division?.trim() ?? 'TE-A']
        );
        extra.rollNo = stu.roll_no;
        extra.program = stu.program;
        extra.division = stu.division;
      }

      await db.query(
        `INSERT INTO notifications (user_id, audience, title, description, type, href)
         VALUES ($1, $2::user_role, $3, $4, 'success'::notification_type, NULL)`,
        [user.id, role, 'Welcome to SmartEval', {
          student: 'Your student account is ready. Submit assessments and track evaluation progress here.',
          staff: 'Your non-teaching staff account is ready. Upload and process scanned answer sheets here.',
          teacher: 'Your teacher account is ready. Create assessments and start evaluating.',
        }[role] ?? 'Your SmartEval account is ready.']
      );

      return { user, extra };
    });

    if (created === null) {
      return next(createError('Roll number already in use. Use a unique identifier.', 'DUPLICATE'));
    }

    const token = signToken(created.user.id);
    res.status(201).json(createSuccess({ token, user: safeUser(created.user, created.extra) }, 'Account created successfully.'));
  } catch (err) {
    if (err.code === '23505') {
      const detail = err.detail ?? '';
      if (detail.includes('email')) return next(createError('An account with this email already exists.', 'DUPLICATE'));
      if (detail.includes('roll_no')) return next(createError('Roll number already registered.', 'DUPLICATE'));
    }
    next(err);
  }
});

/** POST /api/auth/login */
router.post('/login', strictLimiter, validate(schemas.auth.login), async (req, res, next) => {
  try {
    const { email, password, role } = req.body;
    const normalizedEmail = emailKey(email);

    const user = await one(
      `SELECT id, name, email, password_hash, role, title, department, is_approved, is_active
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );

    if (!user) return next(createError('Incorrect email or password.', 'VALIDATION_ERROR'));
    if (role && user.role !== role) {
      return next(createError('This account is not registered as the requested role.', 'VALIDATION_ERROR'));
    }
    if (!user.is_active) return next(createError('This account has been disabled.', 'ACCOUNT_DISABLED'));
    if (!user.is_approved) return next(createError('Account is awaiting approval by your institution.', 'ACCOUNT_UNAPPROVED'));

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return next(createError('Incorrect email or password.', 'VALIDATION_ERROR'));

    const extra = {};
    if (user.role === 'student') {
      const stu = await one('SELECT roll_no, program, division FROM students WHERE user_id = $1', [user.id]);
      if (stu) {
        extra.rollNo = stu.roll_no;
        extra.program = stu.program;
        extra.division = stu.division;
      }
    }

    const token = signToken(user.id);
    res.json(createSuccess({ token, user: safeUser(user, extra) }, 'Signed in successfully.'));
  } catch (err) {
    next(err);
  }
});

/** GET /api/auth/me — restore session after page refresh */
router.get('/me', mediumLimiter, authenticate, async (req, res, next) => {
  try {
    const extra = {};
    if (req.user.role === 'student') {
      const stu = await one('SELECT roll_no, program, division FROM students WHERE user_id = $1', [req.user.id]);
      if (stu) {
        extra.rollNo = stu.roll_no;
        extra.program = stu.program;
        extra.division = stu.division;
      }
    }
    res.json(createSuccess(safeUser(req.user, extra)));
  } catch (err) {
    next(err);
  }
});

/** POST /api/auth/logout — client-side token removal; endpoint exists for future token blacklisting */
router.post('/logout', (req, res) => {
  res.json(createSuccess(null, 'Signed out.'));
});

/** POST /api/auth/forgot-password — request password reset link (stub: email service not configured) */
router.post('/forgot-password', strictLimiter, validate(schemas.auth.forgotPassword), async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = emailKey(email);
    const exists = await one('SELECT 1 FROM users WHERE email = $1', [normalizedEmail]);
    if (!exists) {
      return res.json(createSuccess(null, `If an account exists for ${email}, a reset link is on its way.`));
    }
    res.json(createSuccess(null, `If an account exists for ${email}, a reset link is on its way.`));
  } catch (err) {
    next(err);
  }
});

export default router;
