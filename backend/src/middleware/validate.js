import { z } from 'zod';
import { createError } from '../utils/response.js';

export function validate(schema, where = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[where]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      const first = details[0]?.message ?? 'Invalid input.';
      return next(createError(first, 'VALIDATION_ERROR', details));
    }
    req[where] = result.data;
    next();
  };
}

const email = z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.');
const password = z.string().min(8, 'Password must be at least 8 characters.');
const name = z.string().trim().min(2, 'Name must be at least 2 characters.').max(120);
const role = z.enum(['teacher', 'student']);

export const schemas = {
  auth: {
    register: z.object({
      name,
      email,
      password,
      role,
      rollNo: z.string().trim().optional(),
      program: z.string().trim().optional(),
      division: z.string().trim().optional(),
    }),
    login: z.object({
      email,
      password: z.string().min(1, 'Password is required.'),
      role: role.optional(),
      remember: z.boolean().optional(),
    }),
    forgotPassword: z.object({
      email,
    }),
  },
  student: {
    updateProfile: z.object({
      name: name.optional(),
      email: email.optional(),
      program: z.string().trim().optional(),
      division: z.string().trim().optional(),
    }),
    changePassword: z.object({
      currentPassword: z.string().min(1, 'Current password is required.'),
      newPassword: password,
    }),
  },
  submission: {
    submitAnswers: z.object({
      answers: z.record(
        z.string(),
        z.object({
          text: z.string().optional(),
          code: z.string().optional(),
          language: z.string().optional(),
          fileName: z.string().optional(),
        }).partial().optional()
      ),
    }),
    saveDraft: z.object({
      answers: z.record(
        z.string(),
        z.object({
          text: z.string().optional(),
          code: z.string().optional(),
          language: z.string().optional(),
          fileName: z.string().optional(),
        }).partial()
      ),
    }),
  },
};
