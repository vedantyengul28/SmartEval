/**
 * Cheap, synchronous safety checks for uploaded answer-sheet files.
 *
 * A bulk upload can be a 200 MB class PDF, so the file is never read into
 * memory: the caller passes the first and last slices of the file on disk.
 * These checks are a fast path only — the AI service's PyMuPDF reader is the
 * authority on whether a PDF can actually be rasterised, and it reports
 * corrupted / password-protected files with a typed error during processing.
 * Here we catch the common cases (wrong content, truncated download, an
 * encrypted PDF) so the uploader is told immediately instead of after the job
 * silently fails.
 */

const PDF_MAGIC = '%PDF-';
const PDF_EOF = '%%EOF';
const MAX_HEAD_BYTES = 1024;
const MAX_TAIL_BYTES = 8192;

/** True when the upload is meant to be a PDF (by MIME type or extension). */
export function isPdf(mimeType, originalName) {
  const ext = String(originalName || '').toLowerCase().split('.').pop();
  return mimeType === 'application/pdf' || ext === 'pdf';
}

function ok() {
  return { ok: true };
}

function fail(code, message) {
  return { ok: false, code, message };
}

/**
 * Validate the header/trailer of an uploaded PDF.
 *
 * PDFs are read from the end (`%%EOF` + trailer dictionary), so a partial or
 * interrupted download shows up as a missing `%%EOF`, and a standard encrypted
 * PDF carries an `/Encrypt` reference in that same trailer region.
 */
export function inspectPdf(head, tail) {
  const headStr = Buffer.isBuffer(head) ? head.toString('latin1') : String(head || '');
  const tailStr = Buffer.isBuffer(tail) ? tail.toString('latin1') : String(tail || '');

  if (!headStr.includes(PDF_MAGIC)) {
    return fail('PDF_CORRUPTED', 'The file is not a valid PDF (the %PDF header is missing). It may be corrupted or not a PDF at all.');
  }
  if (!tailStr.includes(PDF_EOF)) {
    return fail('PDF_CORRUPTED', 'The PDF appears truncated or corrupted (no %%EOF marker). Re-export or re-scan the file and upload it again.');
  }
  if (/\/Encrypt\b/.test(tailStr) || /\/Encrypt\b/.test(headStr)) {
    return fail('PDF_PASSWORD_PROTECTED', 'The PDF is password-protected. Remove the password (or print it to a new PDF) and upload the unlocked file.');
  }
  return ok();
}

/** Validate the magic bytes of a PNG / JPG upload. */
export function inspectImage(head) {
  const b = Buffer.isBuffer(head) ? head : Buffer.from(head || '');
  const isPng = b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isJpg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (!isPng && !isJpg) {
    return fail('INVALID_IMAGE', 'The image is not a valid PNG or JPG file.');
  }
  return ok();
}

/** Number of bytes to read from each end of a file for a safety check. */
export const HEAD_BYTES = MAX_HEAD_BYTES;
export const TAIL_BYTES = MAX_TAIL_BYTES;
