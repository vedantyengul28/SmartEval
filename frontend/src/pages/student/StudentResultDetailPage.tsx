import React from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheckIcon } from 'lucide-react';
import { ResultQuestionCard } from '../../components/student/ResultQuestionCard';
import { Badge } from '../../components/ui/Badge';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAsync } from '../../hooks/useAsync';
import { useCountUp } from '../../hooks/useCountUp';
import { resultApi } from '../../services/resultApi';
import { formatDate, formatMarks, toPercent } from '../../utils/format';

export function StudentResultDetailPage() {
  const { id = '' } = useParams();
  const { data, loading, error, reload } = useAsync(() => resultApi.myResult(id), [id]);
  const score = useCountUp(data?.score ?? 0);

  if (loading) return <LoadingState variant="workspace" label="Loading result" />;
  if (error || !data) return <ErrorState title="Result unavailable" message={error ?? 'Not found'} onRetry={() => void reload()} />;

  const pct = toPercent(data.score, data.maxMarks);
  const avgPct = toPercent(data.classAverage, data.maxMarks);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={{ to: '/student/results', label: 'All results' }} title={data.assessmentTitle} description={data.subject} />

      <section aria-label="Overall score" className="mb-6 grid gap-6 rounded-2xl border border-line bg-surface p-6 shadow-card sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div>
          <Badge tone="success" icon={<ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}>
            Teacher Approved
          </Badge>
          <p className="mt-3 text-sm text-ink-soft">
            Approved by <span className="font-medium text-ink">{data.approvedBy}</span> on {formatDate(data.approvedAt)}
          </p>
          <div className="mt-5 max-w-sm space-y-2">
            <div className="flex items-center gap-3 text-xs">
              <span className="w-20 text-ink-muted">You</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
              <span className="tabular w-9 text-right font-medium text-ink">{pct}%</span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="w-20 text-ink-muted">Class avg.</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-navy-300" style={{ width: `${avgPct}%` }} />
              </div>
              <span className="tabular w-9 text-right text-ink-muted">{avgPct}%</span>
            </div>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-ink-muted">Final score</p>
          <p className="tabular font-serif text-[56px] font-semibold leading-none tracking-tight text-ink">
            {formatMarks(Math.round(score * 2) / 2)}
            <span className="font-sans text-2xl font-normal text-ink-muted"> / {data.maxMarks}</span>
          </p>
        </div>
      </section>

      <p className="mb-4 flex items-start gap-2 text-[13px] text-ink-muted">
        <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Your teacher decided every final mark. AI suggestions are shown for transparency only.
      </p>

      <div className="space-y-4">
        {data.questions.map((q) =>
        <ResultQuestionCard key={q.questionNumber} result={q} teacherName={data.approvedBy} />
        )}
      </div>
    </div>);

}