import rateLimit from 'express-rate-limit';
import { createError } from '../utils/response.js';

function limiter(max, windowMs, message) {
  return rateLimit({
    max,
    windowMs,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(createError(message ?? 'Too many requests. Slow down.', 'RATE_LIMITED')),
  });
}

export const strictLimiter = limiter(5, 60_000, 'Too many attempts. Try again in a minute.');
export const mediumLimiter = limiter(60, 60_000);
export const looseLimiter = limiter(300, 60_000);
