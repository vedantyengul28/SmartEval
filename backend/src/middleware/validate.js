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

// Self-service registration is limited to the three whitelisted roles: a user
// must never be able to escalate themselves to 'admin' by picking it at signup.
const registerRole = z.enum(['teacher', 'student', 'staff']);
// Sign-in may target any of the four roles (admins are created by an admin).
const role = z.enum(['teacher', 'student', 'staff', 'admin']);

const questionType = z.enum(['text', 'handwritten', 'programming']);
const rubricCriterion = z.object({
  id: z.string().optional(),
  criteria: z.string().trim().min(1, 'Every rubric criterion needs a name.'),
  marks: z.coerce.number().min(0, 'Rubric marks cannot be negative.'),
});
const testCase = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, 'Every test case needs a label.'),
  input: z.string().default(''),
  expectedOutput: z.string().default(''),
  hidden: z.boolean().optional(),
});
const questionInput = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(10, 'Write the full question (at least 10 characters).'),
  type: questionType,
  maxMarks: z.coerce.number().positive('Marks must be more than 0.'),
  modelAnswer: z.string().optional().default(''),
  expectedConcepts: z.array(z.string().trim().min(1)).optional().default([]),
  keywords: z.array(z.string().trim().min(1)).optional().default([]),
  language: z.string().trim().optional(),
  starterCode: z.string().optional(),
  rubric: z.array(rubricCriterion).optional().default([]),
  testCases: z.array(testCase).optional().default([]),
});

const isoDate = z.string().trim().datetime({ offset: true }).or(z.string().trim().datetime());

export const schemas = {
  auth: {
    register: z.object({
      name,
      email,
      password,
      role: registerRole,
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
  assessment: {
    create: z.object({
      title: z.string().trim().min(3, 'Give the assessment a name (at least 3 characters).').max(255),
      subject: z.string().trim().min(1, 'Subject is required.').max(255),
      description: z.string().trim().max(5000).optional().default(''),
      durationMinutes: z.coerce.number().int().positive('Duration must be more than 0.'),
      totalMarks: z.coerce.number().positive('Total marks must be more than 0.'),
      status: z.enum(['Draft', 'Active', 'Processing', 'Completed', 'Published']).optional(),
      mode: z.enum(['online', 'offline']).optional().default('online'),
      startTime: isoDate.nullable().optional(),
      dueDate: isoDate.nullable().optional(),
      maxAttempts: z.coerce.number().int().positive().optional(),
      questions: z.array(questionInput).max(100).optional().default([]),
    }),
    update: z
      .object({
        title: z.string().trim().min(3, 'Give the assessment a name (at least 3 characters).').max(255).optional(),
        subject: z.string().trim().min(1, 'Subject is required.').max(255).optional(),
        description: z.string().trim().max(5000).optional(),
        durationMinutes: z.coerce.number().int().positive('Duration must be more than 0.').optional(),
        totalMarks: z.coerce.number().positive('Total marks must be more than 0.').optional(),
        startTime: isoDate.nullable().optional(),
        dueDate: isoDate.nullable().optional(),
        maxAttempts: z.coerce.number().int().positive().optional(),
      })
      .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' }),
    enroll: z.object({
      studentIds: z.array(z.string().uuid('Choose valid students.')).min(1, 'Select at least one student.'),
    }),
  },
  question: {
    create: questionInput.extend({
      assessmentId: z.string().uuid('Choose a valid assessment.'),
      number: z.coerce.number().int().positive().optional(),
    }),
    update: questionInput.partial().refine((value) => Object.keys(value).length > 0, {
      message: 'Nothing to update.',
    }),
  },
  review: {
    approve: z.object({
      finalMarks: z.coerce.number().min(0, 'Marks cannot be negative.'),
      feedback: z.string().trim().min(1, 'Add feedback for the student before approving.'),
      comments: z.string().optional().default(''),
      acceptedAI: z.boolean().optional().default(false),
    }),
    // A teacher may correct the OCR transcript of a handwritten answer.
    ocrText: z.object({
      ocrText: z.string().max(200000, 'The OCR text is too long.'),
    }),
    // A teacher may re-point one scanned page at a different question.
    remapPage: z.object({
      pageId: z.string().uuid('Choose a valid page.'),
      questionId: z.string().uuid('Choose a valid question.'),
    }),
  },
  admin: {
    createUser: z.object({
      name,
      email,
      password,
      role: role.default('teacher'),
      rollNo: z.string().trim().optional(),
      program: z.string().trim().optional(),
      division: z.string().trim().optional(),
      title: z.string().trim().optional(),
      department: z.string().trim().optional(),
    }),
    updateUser: z
      .object({
        name: name.optional(),
        role: role.optional(),
        title: z.string().trim().optional(),
        department: z.string().trim().optional(),
        isActive: z.boolean().optional(),
        isApproved: z.boolean().optional(),
      })
      .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' }),
    subject: z.object({
      name: z.string().trim().min(1, 'Subject name is required.').max(255),
      code: z.string().trim().max(64).optional().default(''),
      department: z.string().trim().max(255).optional().default(''),
    }),
    updateSubject: z
      .object({
        name: z.string().trim().min(1).max(255).optional(),
        code: z.string().trim().max(64).optional(),
        department: z.string().trim().max(255).optional(),
      })
      .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' }),
  },
  bulk: {
    resolveException: z.object({
      resolution: z.string().trim().min(1, 'A resolution note is required.'),
      studentId: z.string().uuid('Choose a valid student.').optional(),
    }),
    assignPages: z.object({
      studentId: z.string().uuid('Choose a valid student.'),
      rollNo: z.string().trim().max(64).optional(),
    }),
  },
};
