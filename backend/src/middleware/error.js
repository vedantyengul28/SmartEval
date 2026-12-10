import { env } from '../config/env.js';
import { createError } from '../utils/response.js';

export function notFound(req, _res, next) {
  next(createError(`Route ${req.method} ${req.path} not found.`, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  const code = err.code ?? 'INTERNAL_ERROR';
  const statusMap = {
    VALIDATION_ERROR: 400,
    UNAUTHENTICATED: 401,
    TOKEN_EXPIRED: 401,
    INVALID_TOKEN: 401,
    ACCOUNT_DISABLED: 401,
    ACCOUNT_UNAPPROVED: 403,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    DUPLICATE: 409,
    DUPLICATE_UPLOAD: 409,
    CONFLICT: 409,
    PAYLOAD_TOO_LARGE: 413,
    // Uploaded answer-sheet file problems — the uploader can fix these.
    PDF_CORRUPTED: 400,
    PDF_PASSWORD_PROTECTED: 400,
    INVALID_IMAGE: 400,
    RATE_LIMITED: 429,
    AI_UNAVAILABLE: 503,
  };
  const status = statusMap[code] ?? (err.statusCode ?? 500);
  const safeMessage =
    status >= 500 && env.NODE_ENV === 'production'
      ? 'An unexpected error occurred.'
      : err.message ?? 'An unexpected error occurred.';

  const body = { success: false, message: safeMessage, code };
  if (err.details !== undefined && status < 500) body.details = err.details;

  if (status >= 500) {
    console.error('[error]', code, err.message);
    if (env.NODE_ENV !== 'production') console.error(err.stack);
  }

  res.status(status).json(body);
}
