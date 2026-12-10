import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { BulkJob } from '../../types/operations';

/** How often the dashboard re-reads the job while it is still processing. */
const POLL_MS = 3000;

/**
 * Drives the bulk-processing dashboard straight from the backend.
 *
 * While a job is still running the hook polls GET /bulk-jobs/current so the
 * page counters, identified students, manual-review count and grouping table
 * always reflect the real server state. Nothing is simulated or invented: when
 * the backend has not finished, the UI simply shows the latest real progress.
 */
export function useBulkJob() {
  const { data: initial, loading, error, reload } = useAsync(() => bulkProcessingApi.currentJob());
  const [job, setJob] = useState<BulkJob | null>(null);
  const [paused, setPaused] = useState(false);
  const announced = useRef<string | null>(null);

  useEffect(() => {
    if (initial) setJob(initial);
  }, [initial]);

  const jobId = job?.id;
  const done = !!job && job.totalPages > 0 && job.processedPages >= job.totalPages;

  // Poll the real job while it is still being processed. Pausing only stops the
  // live refresh (the server keeps working); resuming re-reads immediately.
  useEffect(() => {
    if (!jobId || paused || done) return;
    const timer = window.setInterval(async () => {
      try {
        const fresh = await bulkProcessingApi.currentJob();
        if (fresh.id === jobId) setJob(fresh);
      } catch {
        // Transient network/DB hiccup — keep the last known state and retry.
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [jobId, paused, done]);

  useEffect(() => {
    if (done && job && announced.current !== job.id) {
      announced.current = job.id;
      toast.success('Bulk processing completed', {
        description: `${job.fileName} · ${job.studentsIdentified} students ready for review`,
      });
    }
  }, [done, job]);

  const startFromUpload = useCallback(async (file: File, assessmentTitle: string) => {
    try {
      const created = await bulkProcessingApi.startJob(file.name, file.size, assessmentTitle);
      setPaused(false);
      setJob(created);
      toast.message('Processing started', { description: 'Pages are queued for extraction and OCR.' });
    } catch (err) {
      toast.error('Could not start processing', { description: err instanceof Error ? err.message : undefined });
    }
  }, []);

  return { job, loading, error, reload, paused, setPaused, done, startFromUpload };
}
