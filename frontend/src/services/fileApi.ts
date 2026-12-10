import { apiClient } from './apiClient';

/**
 * Scanned answer sheets are stored behind an authenticated endpoint: the
 * backend exposes them as file ids and streams the bytes from `GET /files/:id`.
 * A plain `<img src="/api/files/...">` cannot send the JWT, so we fetch the
 * bytes through the axios client (which attaches the token) and hand back a
 * blob URL the browser can render.
 */
export async function fetchFileObjectUrl(
fileId: string)
: Promise<{url: string;mimeType: string;}> {
  const response = await apiClient.get(`/files/${fileId}`, { responseType: 'blob' });
  const blob: Blob = response.data;
  return { url: URL.createObjectURL(blob), mimeType: blob.type || 'application/octet-stream' };
}
