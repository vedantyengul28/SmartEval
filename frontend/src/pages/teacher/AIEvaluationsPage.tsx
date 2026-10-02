import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GaugeIcon, ScanSearchIcon, TriangleAlertIcon, EyeIcon } from 'lucide-react';
import { SubmissionsTable } from '../../components/submissions/SubmissionsTable';
import { buttonStyles } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatCard } from '../../components/ui/StatCard';
import { useAsync } from '../../hooks/useAsync';
import { evaluationApi } from '../../services/evaluationApi';

type Filter = 'all' | 'Needs Review' | 'AI Evaluated' | 'low';

export function AIEvaluationsPage() {
  const { data, loading, error, reload } = useAsync(() => evaluationApi.queue());
  const [filter, setFilter] = useState<Filter>('all');

  const summary = useMemo(() => {
    const rows = data ?? [];
    const low = rows.filter((s) => (s.confidence ?? 1) < 0.75).length;
    const avg = rows.length ? rows.reduce((sum, s) => sum + (s.confidence ?? 0), 0) / rows.length * 100 : 0;
    return { total: rows.length, low, avg, needsReview: rows.filter((s) => s.status === 'Needs Review').length };
  }, [data]);

  const rows = useMemo(() => {
    const all = data ?? [];
    if (filter === 'low') return all.filter((s) => (s.confidence ?? 1) < 0.75);
    if (filter === 'all') return all;
    return all.filter((s) => s.status === filter);
  }, [data, filter]);

  return (
    <>
      <PageHeader
        title="AI Evaluations"
        description="AI suggestions waiting for your decision. Nothing here is visible to students until you approve it."
        actions={
        data?.[0] &&
        <Link to={`/teacher/evaluations/${data[0].id}`} className={buttonStyles({ variant: 'primary' })}>
              Start reviewing
            </Link>

        } />
      

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card lg:grid-cols-4 [&>*]:bg-surface">
        {loading ?
        Array.from({ length: 4 }).map((_, i) =>
        <div key={i} className="px-5 py-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-6 w-16" />
            </div>
        ) :

        <>
            <StatCard label="Awaiting decision" value={summary.total} icon={ScanSearchIcon} />
            <StatCard label="Marked needs review" value={summary.needsReview} icon={EyeIcon} trendTone="attention" />
            <StatCard label="Low confidence" value={summary.low} icon={TriangleAlertIcon} trend={summary.low ? 'review first' : undefined} trendTone="attention" />
            <StatCard label="Average confidence" value={summary.avg} suffix="%" icon={GaugeIcon} />
          </>
        }
      </div>

      <SegmentedControl
        label="Filter AI evaluations"
        value={filter}
        onChange={setFilter}
        className="mb-4"
        options={[
        { value: 'all', label: 'All', count: summary.total },
        { value: 'Needs Review', label: 'Needs review', count: summary.needsReview },
        { value: 'AI Evaluated', label: 'AI evaluated', count: summary.total - summary.needsReview },
        { value: 'low', label: 'Low confidence', count: summary.low }]
        } />
      

      {loading && <LoadingState rows={6} label="Loading AI evaluations" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading && <SubmissionsTable rows={rows} variant="ai" />}
    </>);

}