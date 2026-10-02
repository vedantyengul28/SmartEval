import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { BulkJob, BulkStudentGroup } from '../../types/operations';

const TICK_MS = 380;
const GROUPING_AT = 45;

function finalize(groups: BulkStudentGroup[]): BulkStudentGroup[] {
  return groups.map((g, i) => g.status === 'Processing' ? { ...g, status: 'Completed', evaluation: `${7 + i % 3} / 10` } : g);
}

/**
 * Drives the bulk-processing dashboard. In demo mode progress is simulated
 * locally; with a real backend this would poll GET /bulk-jobs/:id instead.
 */
export function useBulkJob() {
  const { data: initial, loading, error, reload } = useAsync(() => bulkProcessingApi.currentJob());
  const [job, setJob] = useState<BulkJob | null>(null);
  const [paused, setPaused] = useState(false);
  const template = useRef<BulkStudentGroup[]>([]);

  useEffect(() => {
    if (initial) {
      template.current = initial.groups;
      setJob(initial);
    }
  }, [initial]);

  const done = !!job && job.processedPages >= job.totalPages;

  useEffect(() => {
    if (!job || paused || done) return;
    const timer = window.setTimeout(() => {
      setJob((j) => {
        if (!j) return j;
        const processed = Math.min(j.totalPages, j.processedPages + 1);
        const pct = processed / j.totalPages * 100;
        let groups = j.groups;
        if (!groups.length && pct >= GROUPING_AT) {
          groups = template.current.map((g) => g.status === 'Completed' ? { ...g, status: 'Processing' as const, evaluation: 'Scoring…' } : g);
        }
        if (processed === j.totalPages) groups = finalize(groups);
        return {
          ...j,
          processedPages: processed,
          studentsIdentified: Math.max(j.studentsIdentified, Math.min(29, Math.round(processed * 0.29))),
          needsReview: Math.max(j.needsReview, processed > 60 ? 3 : processed > 30 ? 2 : processed > 8 ? 1 : 0),
          failedPages: Math.max(j.failedPages, processed > 40 ? 1 : 0),
          groups
        };
      });
    }, TICK_MS);
    return () => window.clearTimeout(timer);
  }, [job, paused, done]);

  useEffect(() => {
    if (done && job) toast.success('Bulk processing completed', { description: `${job.fileName} · ${job.studentsIdentified} students ready for review` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const startFromUpload = useCallback(async (file: File, assessmentTitle: string) => {
    try {
      const created = await bulkProcessingApi.startJob(file.name, file.size, assessmentTitle);
      setPaused(false);
      setJob(created);
      toast.message('Processing started', { description: `${created.totalPages} pages queued for extraction and OCR.` });
    } catch (err) {
      toast.error('Could not start processing', { description: err instanceof Error ? err.message : undefined });
    }
  }, []);

  return { job, loading, error, reload, paused, setPaused, done, startFromUpload };
}