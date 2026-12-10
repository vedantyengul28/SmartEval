import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LayersIcon, RefreshCwIcon, RotateCwIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { BulkPage } from '../../types/operations';
import { cn } from '../../utils/cn';
import { formatDate } from '../../utils/format';

export function StaffJobDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: job, loading, error, reload } = useAsync(() => bulkProcessingApi.jobDetail(id), [id]);
  const { data: roster } = useAsync(() => bulkProcessingApi.students());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [studentId, setStudentId] = useState('');
  const [busy, setBusy] = useState<'assign' | 'regroup' | 'process' | null>(null);

  const toggle = (pageId: string) =>
  setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(pageId)) next.delete(pageId);else
    next.add(pageId);
    return next;
  });

  const stats = useMemo(() => job ? [
  { label: 'Pages', value: job.totalPages },
  { label: 'Processed', value: job.processedPages },
  { label: 'Students identified', value: job.studentsIdentified },
  { label: 'Needs review', value: job.needsReview, tone: 'text-warning' },
  { label: 'Failed', value: job.failedPages, tone: 'text-danger' }] : [],
  [job]);

  const assign = async () => {
    if (!studentId || selected.size === 0) {
      toast.error('Pick a student and at least one page.');
      return;
    }
    setBusy('assign');
    try {
      await bulkProcessingApi.assignPages(id, studentId, [...selected]);
      toast.success('Pages assigned', { description: 'The answer sheet was re-scored from its pages.' });
      setSelected(new Set());
      setStudentId('');
      await reload();
    } catch (err) {
      toast.error('Could not assign pages', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(null);
    }
  };

  const regroup = async () => {
    setBusy('regroup');
    try {
      await bulkProcessingApi.regroup(id);
      toast.success('Answer sheets re-grouped');
      await reload();
    } catch (err) {
      toast.error('Could not regroup', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(null);
    }
  };

  const reprocess = async () => {
    setBusy('process');
    try {
      await bulkProcessingApi.process(id);
      toast.success('OCR re-run started');
      await reload();
    } catch (err) {
      toast.error('Could not re-run OCR', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <LoadingState variant="workspace" label="Loading job" />;
  if (error || !job) return <ErrorState message={error ?? 'Bulk job not found.'} onRetry={() => void reload()} />;

  const columns: Column<BulkPage>[] = [
  {
    key: 'select',
    header: '',
    render: (p) =>
    <input
      type="checkbox"
      className="h-4 w-4 rounded border-line accent-accent"
      checked={selected.has(p.id)}
      onChange={() => toggle(p.id)}
      aria-label={`Select page ${p.pageNumber}`} />

  },
  { key: 'page', header: 'Page', sortValue: (p) => p.pageNumber, render: (p) => <span className="tabular font-mono text-[13px]">#{p.pageNumber}</span> },
  { key: 'roll', header: 'Detected roll', sortValue: (p) => p.detectedRollNo ?? '', render: (p) => <span className="tabular font-mono text-[13px]">{p.detectedRollNo ?? '—'}</span> },
  {
    key: 'student',
    header: 'Matched student',
    render: (p) => p.studentName ?
    <span className="text-ink">{p.studentName} <span className="text-ink-muted">· {p.rollNo}</span></span> :

    <span className="text-ink-muted">Unmatched</span>

  },
  {
    key: 'confidence',
    header: 'OCR',
    align: 'right',
    sortValue: (p) => p.ocrConfidence,
    render: (p) => <span className={cn('tabular', p.ocrConfidence < 0.6 ? 'text-warning' : 'text-ink')}>{Math.round(p.ocrConfidence * 100)}%</span>
  },
  {
    key: 'text',
    header: 'Extracted text',
    className: 'max-w-[360px]',
    render: (p) =>
    <p className="text-xs text-ink-soft">{p.ocrText ? `${p.ocrText.slice(0, 160)}${p.ocrText.length > 160 ? '…' : ''}` : <span className="text-ink-muted">No text extracted</span>}</p>

  },
  { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> }];


  return (
    <>
      <PageHeader
        back={{ to: '/staff/dashboard', label: 'Back to dashboard' }}
        title={job.fileName}
        description={`${job.assessmentTitle || 'Unlinked examination'} · uploaded ${formatDate(job.uploadedAt)}`}
        actions={
        <>
            <Button variant="secondary" onClick={() => void regroup()} loading={busy === 'regroup'} leftIcon={<LayersIcon className="h-4 w-4" />}>
              Re-group
            </Button>
            <Button variant="secondary" onClick={() => void reprocess()} loading={busy === 'process'} leftIcon={<RefreshCwIcon className="h-4 w-4" />}>
              Re-run OCR
            </Button>
          </>
        } />
      

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5 [&>*]:bg-surface">
        {stats.map((s) =>
        <div key={s.label} className="px-4 py-3.5">
            <p className="text-[13px] text-ink-muted">{s.label}</p>
            <p className={cn('tabular mt-1.5 text-2xl font-semibold tracking-tight', s.value > 0 && s.tone ? s.tone : 'text-ink')}>{s.value}</p>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Files" bodyClassName="p-0">
          <ul>
            {job.files.map((f) =>
            <li key={f.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{f.fileName}</p>
                  <p className="text-xs text-ink-muted">{f.pageCount} pages · {f.groupCount} groups</p>
                </div>
                <StatusBadge status={f.status} />
              </li>
            )}
          </ul>
        </Panel>

        <div className="lg:col-span-2">
          <Panel
            title="Page grouping"
            description="Select pages and assign them to a student to fix incorrect grouping."
            bodyClassName="p-0"
            actions={
            <div className="flex items-center gap-2">
                <Select
                aria-label="Assign to student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="h-8 w-56 text-[13px]">
                
                  <option value="">Assign {selected.size} page(s) to…</option>
                  {roster?.map((s) =>
                <option key={s.id} value={s.id}>
                      {s.rollNo} · {s.name}
                    </option>
                )}
                </Select>
                <Button size="sm" variant="primary" onClick={() => void assign()} loading={busy === 'assign'} disabled={selected.size === 0} leftIcon={<RotateCwIcon className="h-3.5 w-3.5" />}>
                  Assign
                </Button>
              </div>
            }>
            
            <DataTable
              caption="Scanned answer-sheet pages"
              columns={columns}
              rows={job.pages}
              rowKey={(p) => p.id}
              pageSize={15}
              className="rounded-none border-0 shadow-none"
              empty={<EmptyState icon={LayersIcon} title="No pages yet" description="Pages appear once OCR has processed the upload." />} />
            
          </Panel>
        </div>
      </div>
    </>);

}
