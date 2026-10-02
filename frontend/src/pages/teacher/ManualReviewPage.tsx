import React, { useMemo, useState } from 'react';
import { ArrowLeftIcon, CircleCheckIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ExceptionDetail } from '../../components/review/ExceptionDetail';
import { ExceptionList } from '../../components/review/ExceptionList';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import { studentApi } from '../../services/studentApi';
import { cn } from '../../utils/cn';

export function ManualReviewPage() {
  const { data, loading, error, reload, setData } = useAsync(() => bulkProcessingApi.exceptions());
  const { data: students } = useAsync(() => studentApi.list());
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDetailOnMobile, setShowDetailOnMobile] = useState(false);

  const items = useMemo(() => (data ?? []).filter((e) => filter === 'open' ? !e.resolved : e.resolved), [data, filter]);
  const openCount = data?.filter((e) => !e.resolved).length ?? 0;
  const selected = items.find((e) => e.id === selectedId) ?? items[0] ?? null;

  const select = (id: string) => {
    setSelectedId(id);
    setShowDetailOnMobile(true);
  };

  const resolve = async (resolution: string, studentId?: string) => {
    if (!selected) return;
    try {
      const updated = await bulkProcessingApi.resolveException(selected.id, resolution, studentId);
      const remaining = items.filter((e) => e.id !== selected.id);
      setData((prev) => prev?.map((e) => e.id === updated.id ? updated : e) ?? null);
      toast.success('Exception resolved', { description: updated.resolution });
      setSelectedId(remaining[0]?.id ?? null);
      if (!remaining.length) setShowDetailOnMobile(false);
    } catch (err) {
      toast.error('Could not resolve', { description: err instanceof Error ? err.message : undefined });
    }
  };

  return (
    <>
      <PageHeader
        title="Manual review"
        description="Pages SmartEval couldn't process with confidence. Resolve them so every student's answer reaches evaluation." />
      

      {loading && <LoadingState variant="workspace" label="Loading exception queue" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data &&
      <div className="grid overflow-hidden rounded-xl border border-line bg-surface shadow-card lg:grid-cols-[340px_1fr]">
          <div className={cn('border-line lg:border-r', showDetailOnMobile && 'hidden lg:block')}>
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <SegmentedControl
              label="Exception status"
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setSelectedId(null);
              }}
              options={[
              { value: 'open', label: 'Open', count: openCount },
              { value: 'resolved', label: 'Resolved', count: data.length - openCount }]
              } />
            
            </div>
            {items.length ?
          <ExceptionList items={items} selectedId={selected?.id ?? null} onSelect={select} /> :

          <EmptyState
            icon={CircleCheckIcon}
            title={filter === 'open' ? 'Queue is clear' : 'Nothing resolved yet'}
            description={filter === 'open' ? 'Every page has been mapped and processed.' : 'Resolved exceptions will be listed here.'} />

          }
          </div>

          <div className={cn('min-w-0', !showDetailOnMobile && 'hidden lg:block')}>
            <button
            type="button"
            onClick={() => setShowDetailOnMobile(false)}
            className="flex items-center gap-1.5 border-b border-line px-5 py-3 text-[13px] font-medium text-ink-muted lg:hidden">
            
              <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Back to queue
            </button>
            {selected ?
          <ExceptionDetail key={selected.id} item={selected} students={students ?? []} onResolve={resolve} /> :

          <EmptyState icon={CircleCheckIcon} title="Select an exception" description="Choose an item from the queue to inspect the scan and resolve it." className="py-24" />
          }
          </div>
        </div>
      }
    </>);

}