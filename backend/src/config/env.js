import 'dotenv/config';

const required = ['JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length && process.env.NODE_ENV !== 'test') {
  console.warn('[env] Missing environment variables:', missing.join(', '));
}

export const env = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  DATABASE: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number(process.env.DATABASE_PORT ?? 5432),
    database: process.env.DATABASE_NAME ?? 'smarteval',
    user: process.env.DATABASE_USER ?? 'postgres',
    password: process.env.DATABASE_PASSWORD ?? 'postgres',
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  },
  JWT: {
    secret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret-change-me-please-0123456789',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  },
  FRONTEND_URL: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  AI_SERVICE_URL: process.env.AI_SERVICE_URL ?? 'http://localhost:8000',
  UPLOAD: {
    dir: process.env.UPLOAD_DIR ?? './uploads',
    maxSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB ?? 10),
  },
};
