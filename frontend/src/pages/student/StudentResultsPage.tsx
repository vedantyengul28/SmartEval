import React from 'react';
import { Link } from 'react-router-dom';
import { AwardIcon, ChevronRightIcon, HourglassIcon, UserCheckIcon } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAsync } from '../../hooks/useAsync';
import { resultApi } from '../../services/resultApi';
import { studentApi } from '../../services/studentApi';
import { cn } from '../../utils/cn';
import { formatDate, formatMarks, toPercent } from '../../utils/format';

export function StudentResultsPage() {
  const { data, loading, error, reload } = useAsync(() => resultApi.myResults());
  const { data: mine } = useAsync(() => studentApi.myAssessments());
  const pending = (mine ?? []).filter((a) => a.status === 'Submitted' || a.status === 'Evaluating');

  return (
    <>
      <PageHeader title="Results" description="Every result here has been reviewed and approved by your teacher." />
      {loading && <LoadingState variant="list" rows={3} />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data &&
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          {data.length === 0 && pending.length === 0 && <EmptyState icon={AwardIcon} title="No results yet" description="Results appear here once your teacher approves them." />}
          <ul>
            {data.map((r) => {
            const pct = toPercent(r.score, r.maxMarks);
            return (
              <li key={r.assessmentId}>
                  <Link to={`/student/results/${r.assessmentId}`} className="group flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 transition-colors hover:bg-canvas sm:flex-nowrap">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{r.assessmentTitle}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                        <span>{r.subject}</span>
                        <span className="inline-flex items-center gap-1 text-success">
                          <UserCheckIcon className="h-3 w-3" aria-hidden="true" />
                          Approved by {r.approvedBy}
                        </span>
                        <span>{formatDate(r.approvedAt)}</span>
                      </p>
                    </div>
                    <div className="w-32">
                      <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
                        <div className={cn('h-full rounded-full', pct >= 75 ? 'bg-success' : 'bg-accent')} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="tabular mt-1 text-right text-xs text-ink-muted">{pct}%</p>
                    </div>
                    <p className="tabular w-24 text-right text-xl font-semibold text-ink">
                      {formatMarks(r.score)}
                      <span className="text-sm font-normal text-ink-muted"> / {r.maxMarks}</span>
                    </p>
                    <ChevronRightIcon className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>);

          })}
            {pending.map((a) =>
          <li key={a.assessmentId} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink-soft">{a.title}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{a.subject}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <HourglassIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Awaiting teacher approval
                </span>
              </li>
          )}
          </ul>
        </div>
      }
    </>);

}