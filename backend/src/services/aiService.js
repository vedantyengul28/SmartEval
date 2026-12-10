/**
 * Thin HTTP client for the SmartEval AI/ML service (FastAPI).
 *
 * Every failure is mapped to an `AI_UNAVAILABLE` error so the API layer returns
 * HTTP 503 and the UI can tell the teacher to grade manually — the backend never
 * invents an AI score when the models are down.
 */
import { env } from '../config/env.js';
import { createError } from '../utils/response.js';

const BASE = env.AI_SERVICE_URL.replace(/\/$/, '');
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS ?? 120000);

async function requestJson(path, { method = 'GET', body, timeout = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const detail = (json && json.detail) || res.statusText || 'AI service error';
      throw createError(`AI service: ${detail}`, 'AI_UNAVAILABLE');
    }
    return json;
  } catch (err) {
    if (err.code === 'AI_UNAVAILABLE') throw err;
    throw createError(`AI service is unreachable (${err.message}).`, 'AI_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

/** Multipart OCR upload for a scan stored on disk. */
async function requestOcr(filePath, filename, pageToken, pageDir) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const buffer = await (await import('node:fs/promises')).readFile(filePath);
    const form = new FormData();
    form.append('file', new Blob([buffer]), filename);
    // The token names the per-page PNGs the service writes so the caller can
    // store and stream the original scanned pages. `pageDir` is the directory
    // the backend owns for those images (it is the side that serves them).
    if (pageToken) form.append('page_token', pageToken);
    if (pageDir) form.append('page_dir', pageDir);
    const res = await fetch(`${BASE}/ocr`, { method: 'POST', body: form, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const detail = (json && json.detail) || res.statusText || 'AI service error';
      // A corrupted / password-protected PDF is a file problem the uploader can
      // fix, not a model outage — surface it with its own error code so the job
      // records an actionable message instead of a generic AI_UNAVAILABLE.
      if (/PDF_PASSWORD_PROTECTED/.test(detail)) {
        throw createError('The PDF is password-protected and could not be read.', 'PDF_PASSWORD_PROTECTED');
      }
      if (/PDF_CORRUPTED/.test(detail)) {
        throw createError('The PDF is corrupted and could not be read.', 'PDF_CORRUPTED');
      }
      throw createError(`AI service (OCR): ${detail}`, 'AI_UNAVAILABLE');
    }
    return json;
  } catch (err) {
    if (err.code === 'AI_UNAVAILABLE' || err.code === 'PDF_PASSWORD_PROTECTED' || err.code === 'PDF_CORRUPTED') {
      throw err;
    }
    throw createError(`AI service is unreachable (${err.message}).`, 'AI_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

export const aiService = {
  health: () => requestJson('/health', { timeout: 5000 }),
  evaluateText: (payload) => requestJson('/evaluate/text', { method: 'POST', body: payload }),
  evaluateCode: (payload) => requestJson('/evaluate/code', { method: 'POST', body: payload }),
  ocr: (filePath, filename, pageToken, pageDir) => requestOcr(filePath, filename, pageToken, pageDir),
};
