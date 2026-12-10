import { useMemo, useState } from 'react';
import { CircleCheckIcon, RotateCwIcon, TriangleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Field, Select, Textarea } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { ReviewException } from '../../types/operations';
import { cn } from '../../utils/cn';
import { timeAgo } from '../../utils/format';

const severityTone: Record<ReviewException['severity'], BadgeTone> = { high: 'danger', medium: 'warning', low: 'info' };

type Filter = 'open' | 'resolved' | 'all';

export function StaffExceptionsPage() {
  const { data, loading, error, reload } = useAsync(() => bulkProcessingApi.exceptions());
  const { data: roster } = useAsync(() => bulkProcessingApi.students());
  const [filter, setFilter] = useState<Filter>('open');
  const [active, setActive] = useState<ReviewException | null>(null);
  const [note, setNote] = useState('');
  const [studentId, setStudentId] = useState('');
  const [saving, setSaving] = useState(false);

  const counts = useMemo(() => ({
    open: data?.filter((e) => !e.resolved).length ?? 0,
    resolved: data?.filter((e) => e.resolved).length ?? 0,
    all: data?.length ?? 0,
  }), [data]);

  const visible = (data ?? []).filter((e) =>
  filter === 'all' ? true : filter === 'open' ? !e.resolved : e.resolved
  );

  const openResolve = (exception: ReviewException) => {
    setActive(exception);
    setNote('');
    setStudentId(exception.suggestedStudentId ?? '');
  };

  const submit = async () => {
    if (!active) return;
    if (!note.trim()) {
      toast.error('Add a short resolution note.');
      return;
    }
    setSaving(true);
    try {
      await bulkProcessingApi.resolveException(active.id, note.trim(), studentId || undefined);
      toast.success('Exception resolved', { description: 'The page grouping was updated.' });
      setActive(null);
      await reload();
    } catch (err) {
      toast.error('Could not resolve exception', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Manual corrections"
        description="Answer sheets the system could not confidently match to a student. Correct the roll number or page grouping — you cannot change marks here."
        actions={
        <Button variant="secondary" onClick={() => void reload()} leftIcon={<RotateCwIcon className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        } />
      

      <SegmentedControl
        label="Exception filter"
        className="mb-4"
        value={filter}
        onChange={(v) => setFilter(v)}
        options={[
        { value: 'open', label: 'Open', count: counts.open },
        { value: 'resolved', label: 'Resolved', count: counts.resolved },
        { value: 'all', label: 'All', count: counts.all }]
        } />
      

      {loading && <LoadingState rows={5} label="Loading exceptions" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}

      {!loading && !error && visible.length === 0 &&
      <EmptyState
        icon={CircleCheckIcon}
        title={filter === 'open' ? 'No open exceptions' : 'Nothing here'}
        description={filter === 'open' ? 'Every answer sheet has been matched to a student.' : 'Adjust the filter to see other exceptions.'} />

      }

      <div className="space-y-3">
        {visible.map((exception) =>
        <article key={exception.id} className="rounded-xl border border-line bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-start gap-3">
              <Badge tone={severityTone[exception.severity]} icon={<TriangleAlertIcon className="h-3.5 w-3.5" aria-hidden="true" />}>
                {exception.type}
              </Badge>
              {exception.resolved && <Badge tone="success">Resolved</Badge>}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink">{exception.problem}</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {exception.fileName} · page {exception.page} · detected roll {exception.detectedRollNo ?? '—'} · confidence {Math.round(exception.confidence)}% · {timeAgo(exception.createdAt)}
                </p>
              </div>
              {!exception.resolved &&
            <Button size="sm" variant="primary" onClick={() => openResolve(exception)}>
                  Resolve
                </Button>
            }
            </div>
            {exception.detectedText &&
          <pre className={cn('mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs leading-relaxed text-ink-soft')}>
                {exception.detectedText}
              </pre>
          }
            {exception.resolution &&
          <p className="mt-3 rounded-lg border border-success/20 bg-success-soft/50 px-3 py-2 text-xs text-ink-soft">
                <span className="font-medium text-success">Resolution: </span>{exception.resolution}
              </p>
          }
            {exception.suggestedStudentId && !exception.resolved &&
          <p className="mt-2 text-xs text-ink-muted">
                Suggested match: {roster?.find((s) => s.id === exception.suggestedStudentId)?.name ?? exception.suggestedStudentId}
              </p>
          }
          </article>
        )}
      </div>

      <Modal
        open={!!active}
        onClose={() => (saving ? undefined : setActive(null))}
        title="Resolve exception"
        description={active ? `${active.type} · ${active.fileName}, page ${active.page}` : undefined}
        footer={
        <>
            <Button variant="ghost" onClick={() => setActive(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void submit()} loading={saving} data-autofocus>
              Save correction
            </Button>
          </>
        }>
        
        <div className="space-y-4">
          <Field label="Correct student (optional)" htmlFor="exc-student" hint="Assigning a student links the page and following continuation pages to their answer sheet.">
            <Select id="exc-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Leave unassigned</option>
              {roster?.map((s) =>
              <option key={s.id} value={s.id}>
                  {s.rollNo} · {s.name} ({s.division})
                </option>
              )}
            </Select>
          </Field>
          <Field label="Resolution note" htmlFor="exc-note" required hint="Explain what you corrected, e.g. “Roll number reads 220112”.">
            <Textarea id="exc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Describe the correction…" />
          </Field>
        </div>
      </Modal>
    </>);

}
