import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheckIcon, CircleXIcon, FileTextIcon, LayersIcon, UploadIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { buttonStyles, Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Field, Select } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import { cn } from '../../utils/cn';
import { formatDate, formatFileSize } from '../../utils/format';

type QueueStatus = 'queued' | 'uploading' | 'done' | 'error';

interface QueueItem {
  id: string;
  file: File;
  progress: number;
  status: QueueStatus;
  error?: string;
}

const ACCEPT = '.pdf,.png,.jpg,.jpeg';
const MAX_MB = 200;

export function StaffUploadPage() {
  const { data: assessments } = useAsync(() => bulkProcessingApi.assessments());
  const { data: history, reload: reloadHistory } = useAsync(() => bulkProcessingApi.history());
  const [assessmentId, setAssessmentId] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (assessments?.length && !assessmentId) setAssessmentId(assessments[0].id);
  }, [assessments, assessmentId]);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const next: QueueItem[] = [];
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ACCEPT.includes(ext)) {
        toast.error('Unsupported file', { description: `${file.name} is not a PDF or image.` });
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        toast.error('File too large', { description: `${file.name} exceeds ${MAX_MB} MB.` });
        continue;
      }
      next.push({ id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, file, progress: 0, status: 'queued' });
    }
    setQueue((prev) => [...prev, ...next]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const update = (id: string, patch: Partial<QueueItem>) =>
  setQueue((prev) => prev.map((q) => q.id === id ? { ...q, ...patch } : q));

  const uploadAll = async () => {
    if (!assessmentId) {
      toast.error('Select an examination first');
      return;
    }
    setUploading(true);
    for (const item of queue.filter((q) => q.status === 'queued' || q.status === 'error')) {
      update(item.id, { status: 'uploading', progress: 0, error: undefined });
      try {
        await bulkProcessingApi.upload(item.file, (percent) => update(item.id, { progress: percent }), assessmentId);
        update(item.id, { status: 'done', progress: 100 });
      } catch (err) {
        update(item.id, { status: 'error', error: err instanceof Error ? err.message : 'Upload failed' });
      }
    }
    setUploading(false);
    toast.success('Upload finished', { description: 'OCR and roll-number detection have started.' });
    void reloadHistory();
  };

  const remove = (id: string) => setQueue((prev) => prev.filter((q) => q.id !== id));

  return (
    <>
      <PageHeader
        title="Upload answer sheets"
        description="Upload one combined class PDF, or several per-student PDFs. Every page is rasterised, OCR'd and grouped automatically." />
      

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Panel title="Examination" description="Attach the upload to the examination being evaluated.">
            <Field label="Examination" htmlFor="staff-assessment">
              <Select id="staff-assessment" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
                <option value="">Select an examination…</option>
                {assessments?.map((a) =>
                <option key={a.id} value={a.id}>
                    {a.title} — {a.subject} ({a.mode})
                  </option>
                )}
              </Select>
            </Field>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Combined PDFs contain many students (a roll number marks the first page of each sheet). Separate PDFs are matched to a student by their roll number or by a manual correction.
            </p>
          </Panel>

          <Panel title="Upload history" bodyClassName="p-0">
            {history && history.length > 0 ?
            <ul>
                {history.map((h) =>
              <li key={h.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">{h.fileName}</p>
                      <p className="truncate text-xs text-ink-muted">{h.totalPages} pages · {formatDate(h.uploadedAt)}</p>
                    </div>
                    <StatusBadge status={h.status} />
                  </li>
              )}
              </ul> :

            <EmptyState icon={LayersIcon} title="No uploads yet" description="Your processed files will appear here." />
            }
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <Panel
            title="Answer sheet files"
            description="Drag files in or browse. PDF, PNG or JPG up to 200 MB each."
            actions={
            <Button variant="primary" onClick={() => void uploadAll()} loading={uploading} disabled={!queue.some((q) => q.status === 'queued' || q.status === 'error')} leftIcon={<UploadIcon className="h-4 w-4" />}>
                Upload all
              </Button>
            }>
            
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-canvas px-6 py-10 text-center transition-colors hover:border-accent/60 hover:bg-accent-soft/30">
              
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink-soft">
                <UploadIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="mt-4 text-sm font-semibold text-ink">Drop combined or per-student PDFs here</span>
              <span className="mt-1 text-[13px] text-ink-muted">or <span className="font-medium text-accent">browse files</span></span>
              <input ref={inputRef} type="file" multiple accept={ACCEPT} className="sr-only" onChange={(e) => addFiles(e.target.files)} />
            </label>

            {queue.length > 0 &&
            <ul className="mt-4 space-y-2">
                {queue.map((item) =>
              <li key={item.id} className={cn('rounded-lg border p-3', item.status === 'error' ? 'border-danger/30' : item.status === 'done' ? 'border-success/30' : 'border-line')}>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-soft">
                        <FileTextIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink">{item.file.name}</p>
                        <p className="text-xs text-ink-muted">
                          {formatFileSize(item.file.size)}
                          {item.status === 'uploading' && ` · Uploading ${item.progress}%`}
                          {item.status === 'done' && ' · Uploaded — processing'}
                          {item.status === 'error' && ` · ${item.error}`}
                        </p>
                      </div>
                      {item.status === 'done' && <CircleCheckIcon className="h-5 w-5 text-success" aria-label="Uploaded" />}
                      {item.status === 'error' && <CircleXIcon className="h-5 w-5 text-danger" aria-label="Failed" />}
                      {item.status !== 'uploading' &&
                  <Button size="icon-sm" variant="ghost" aria-label="Remove file" onClick={() => remove(item.id)}>
                          <XIcon className="h-4 w-4" />
                        </Button>
                  }
                    </div>
                    {item.status === 'uploading' && <ProgressBar value={item.progress} className="mt-3" size="sm" label="Upload progress" />}
                  </li>
              )}
              </ul>
            }
          </Panel>

          <div className="mt-4 flex justify-end">
            <Link to="/staff/dashboard" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Go to processing dashboard
            </Link>
          </div>
        </div>
      </div>
    </>);

}
