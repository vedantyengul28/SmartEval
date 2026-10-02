import { useCallback, useState } from 'react';

export type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';
export type UploadFn = (file: File, onProgress: (percent: number) => void) => Promise<void>;

/** Tracks progress for an upload performed by an API service function. */
export function useFileUpload(uploadFn: UploadFn) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (next: File) => {
      setFile(next);
      setProgress(0);
      setError(null);
      setStatus('uploading');
      try {
        await uploadFn(next, setProgress);
        setProgress(100);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Upload failed');
      }
    },
    [uploadFn]
  );

  const reset = useCallback(() => {
    setFile(null);
    setProgress(0);
    setStatus('idle');
    setError(null);
  }, []);

  return { file, progress, status, error, upload, reset };
}