import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileTextIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { ProcessingTimeline } from '../../components/bulk/ProcessingTimeline';
import { StudentGroupingTable } from '../../components/bulk/StudentGroupingTable';
import { useBulkJob } from '../../components/bulk/useBulkJob';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { FileUploader } from '../../components/ui/FileUploader';
import { Field, Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { bulkStages } from '../../data/operationsData';
import { useAsync } from '../../hooks/useAsync';
import { useCountUp } from '../../hooks/useCountUp';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import { formatDate, timeAgo } from '../../utils/format';

export function BulkProcessingPage() {
  const { job, loading, error, reload, paused, setPaused, done, startFromUpload } = useBulkJob();
  const { data: assessments } = useAsync(() => bulkProcessingApi.assessments());
  const { data: history, reload: reloadHistory } = useAsync(() => bulkProcessingApi.history());
  const [assessmentId, setAssessmentId] = useState('');
  const percent = job && job.totalPages > 0 ? Math.round(job.processedPages / job.totalPages * 100) : 0;
  const animatedPercent = useCountUp(percent, 0.25);

  useEffect(() => {
    if (assessments?.length && !assessmentId) setAssessmentId(assessments[0].id);
  }, [assessments, assessmentId]);

  // Tie the upload to the selected examination so the job is scoped correctly;
  // without an examination the backend would store the job unattached.
  const uploadWithAssessment = useCallback(
    (file: File, onProgress: (percent: number) => void) => {
      if (!assessmentId) return Promise.reject(new Error('Select an examination before uploading.'));
      return bulkProcessingApi.upload(file, onProgress, assessmentId);
    },
    [assessmentId]
  );

  const selectedAssessment = assessments?.find((a) => a.id === assessmentId);

  if (loading) return <LoadingState variant="workspace" label="Loading bulk processing" />;
  if (error || !job) return <ErrorState message={error ?? 'No processing job found.'} onRetry={() => void reload()} />;

  const stats = [
  { label: 'Pages processed', value: `${job.processedPages} / ${job.totalPages}` },
  { label: 'Students identified', value: job.studentsIdentified },
  { label: 'Needs manual review', value: job.needsReview, href: '/teacher/manual-review', tone: 'text-warning' },
  { label: 'Failed pages', value: job.failedPages, href: '/teacher/manual-review', tone: 'text-danger' }];


  return (
    <>
      <PageHeader title="Bulk processing" description="Upload a whole class's scanned answer sheets as one PDF. Pages are split, matched to students, read with OCR and evaluated." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Upload Class Answer Sheets" description="One PDF per question or per assessment.">
          <div className="space-y-4">
            <Field label="Assessment" htmlFor="bulk-assessment">
              <Select id="bulk-assessment" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
                <option value="">Select an examination…</option>
                {assessments?.map((a) =>
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                )}
              </Select>
            </Field>
            <FileUploader
              title="Drop the class PDF here"
              accept={['pdf']}
              maxSizeMB={200}
              uploadFn={uploadWithAssessment}
              onUploaded={(file) => {
                void startFromUpload(file, selectedAssessment?.title ?? '');
                void reloadHistory();
              }} />
            
          </div>
        </Panel>

        <section className="rounded-xl border border-line bg-surface shadow-card lg:col-span-2" aria-labelledby="job-heading">
          <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-subtle text-ink-soft">
              <FileTextIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="job-heading" className="truncate text-[15px] font-semibold text-ink">{job.fileName}</h2>
              <p className="truncate text-xs text-ink-muted">
                {job.assessmentTitle} · {job.questionLabel} · {job.fileSizeMB} MB · uploaded {timeAgo(job.uploadedAt)}
              </p>
            </div>
            <StatusBadge status={done ? 'Completed' : 'Processing'} />
            {!done &&
            <Button size="sm" variant="secondary" onClick={() => setPaused(!paused)} leftIcon={paused ? <PlayIcon className="h-3.5 w-3.5" /> : <PauseIcon className="h-3.5 w-3.5" />}>
                {paused ? 'Resume' : 'Pause'}
              </Button>
            }
          </header>
          <div className="p-5">
            <div className="flex items-end justify-between gap-4">
              <p className="tabular text-[40px] font-semibold leading-none tracking-tight text-ink">{Math.round(animatedPercent)}%</p>
              <p className="pb-1 text-[13px] text-ink-muted">{done ? 'Ready for teacher review' : paused ? 'Paused' : `Processing page ${job.processedPages + 1} of ${job.totalPages}`}</p>
            </div>
            <ProgressBar value={percent} size="lg" tone={done ? 'success' : 'accent'} className="mt-4" label="Overall processing progress" />
            <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 [&>*]:bg-surface">
              {stats.map((s) =>
              <div key={s.label} className="px-4 py-3">
                  <dt className="text-xs text-ink-muted">{s.label}</dt>
                  <dd className={`tabular mt-1 text-xl font-semibold ${s.tone && Number(s.value) > 0 ? s.tone : 'text-ink'}`}>
                    {s.href && Number(s.value) > 0 ?
                  <Link to={s.href} className="underline-offset-4 hover:underline">
                        {s.value}
                      </Link> :

                  s.value
                  }
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Panel title="Processing timeline">
            <ProcessingTimeline stages={bulkStages} percent={percent} paused={paused} />
          </Panel>
          <Panel title="Previous uploads" bodyClassName="p-0">
            <ul>
              {history?.map((h) =>
              <li key={h.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{h.fileName}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {h.totalPages} pages · {formatDate(h.uploadedAt)}
                    </p>
                  </div>
                  <StatusBadge status={h.status} />
                </li>
              )}
            </ul>
          </Panel>
        </div>
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Student grouping</h2>
            <p className="text-xs text-ink-muted">{job.groups.length} of {job.studentsIdentified} students shown</p>
          </div>
          <StudentGroupingTable groups={job.groups} />
        </div>
      </div>
    </>);

}