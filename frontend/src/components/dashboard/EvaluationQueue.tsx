import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, CircleCheckIcon } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { evaluationApi } from '../../services/evaluationApi';
import { cn } from '../../utils/cn';
import { formatMarks, questionTypeLabel, timeAgo } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { buttonStyles } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';
import { Panel } from '../ui/Panel';
import { StatusBadge } from '../ui/StatusBadge';

const LOW_CONFIDENCE = 0.75;

export function EvaluationQueue({ limit = 5 }: {limit?: number;}) {
  const { data, loading, error, reload } = useAsync(() => evaluationApi.queue());

  return (
    <Panel
      title="Evaluation queue"
      description="Lowest AI confidence first — these need your judgement most"
      bodyClassName="p-0"
      actions={
      <Link to="/teacher/evaluations" className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
          View all
          <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }>
      
      {loading &&
      <div className="p-5">
          <LoadingState variant="list" rows={4} label="Loading queue" />
        </div>
      }
      {error &&
      <div className="p-5">
          <ErrorState message={error} onRetry={() => void reload()} />
        </div>
      }
      {data && data.length === 0 && <EmptyState icon={CircleCheckIcon} title="Queue is clear" description="Every AI suggestion has been reviewed. New submissions will appear here." />}
      {data && data.length > 0 &&
      <ul>
          {data.slice(0, limit).map((s) => {
          const low = (s.confidence ?? 1) < LOW_CONFIDENCE;
          return (
            <li key={s.id} className="flex flex-col gap-3 border-b border-line px-5 py-4 transition-colors last:border-0 hover:bg-canvas/70 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar name={s.studentName} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">
                      {s.studentName} <span className="font-normal text-ink-muted">· {s.rollNo}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-ink-soft">{s.questionText}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {s.assessmentTitle} · {questionTypeLabel[s.questionType]} · {timeAgo(s.submittedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-11 sm:pl-0">
                  <div className="text-right">
                    <p className="tabular text-sm font-semibold text-ai">
                      AI {formatMarks(s.aiScore ?? 0)}/{s.maxMarks}
                    </p>
                    <p className={cn('tabular text-[11px]', low ? 'font-medium text-warning' : 'text-ink-muted')}>
                      {Math.round((s.confidence ?? 0) * 100)}% conf.{low && ' · low'}
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                  <Link to={`/teacher/evaluations/${s.id}`} className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                    Review
                  </Link>
                </div>
              </li>);

        })}
        </ul>
      }
    </Panel>);

}