import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { one } from '../config/db.js';
import { createError } from '../utils/response.js';

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(createError('Authentication required.', 'UNAUTHENTICATED'));

    const decoded = jwt.verify(token, env.JWT.secret);
    const user = await one(
      'SELECT id, email, name, role, title, department, is_approved, is_active FROM users WHERE id = $1',
      [decoded.sub]
    );
    if (!user) return next(createError('Authentication failed.', 'UNAUTHENTICATED'));
    if (!user.is_active) return next(createError('Account is disabled.', 'ACCOUNT_DISABLED'));
    if (!user.is_approved) return next(createError('Account awaiting approval.', 'ACCOUNT_UNAPPROVED'));

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(createError('Session expired. Please sign in again.', 'TOKEN_EXPIRED'));
    }
    return next(createError('Invalid authentication token.', 'INVALID_TOKEN'));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(createError('Authentication required.', 'UNAUTHENTICATED'));
    if (!roles.includes(req.user.role)) {
      return next(createError('You do not have permission to access this resource.', 'FORBIDDEN'));
    }
    next();
  };
}

export async function loadStudent(req, _res, next) {
  if (!req.user || req.user.role !== 'student') return next();
  try {
    const student = await one(
      'SELECT id, user_id, roll_no, program, division FROM students WHERE user_id = $1',
      [req.user.id]
    );
    if (student) req.student = student;
    next();
  } catch (err) {
    next(err);
  }
}
