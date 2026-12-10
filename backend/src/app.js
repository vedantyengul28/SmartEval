import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/student.js';
import assessmentRoutes from './routes/assessment.js';
import submissionRoutes from './routes/submission.js';
import resultRoutes from './routes/result.js';
import dashboardRoutes from './routes/dashboard.js';
import questionRoutes from './routes/question.js';
import evaluationRoutes from './routes/evaluation.js';
import bulkRoutes from './routes/bulk.js';
import adminRoutes from './routes/admin.js';
import fileRoutes from './routes/files.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean),
  credentials: true,
  exposedHeaders: ['X-Total-Count'],
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.get('/api', (_req, res) => {
  res.json({
    success: true,
    message: 'SmartEval Backend API',
    data: { version: '1.0.0', env: env.NODE_ENV },
  });
});

app.use('/api/auth', authRoutes);

// Shared/teacher-scoped routes (notifications, search, subjects, health, and the
// teacher student-roster at GET /api/students) must be mounted before the
// student-gated /api/students router, otherwise `requireRole('student')` inside
// studentRoutes rejects teachers with 403 before the roster route is reached.
app.use('/api', dashboardRoutes);

app.use('/api/students', studentRoutes);
app.use('/api/students', resultRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/student', resultRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/assessments', submissionRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/evaluations', evaluationRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/bulk-jobs', bulkRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/files', fileRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
