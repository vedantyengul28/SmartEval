import React from 'react';
import { Link } from 'react-router-dom';
import type { Assessment } from '../../types/assessment';
import { timeAgo, toPercent } from '../../utils/format';
import { ProgressBar } from '../ui/ProgressBar';
import { StatusBadge } from '../ui/StatusBadge';

export function AssessmentCard({ assessment: a }: {assessment: Assessment;}) {
  const progress = toPercent(a.evaluated, a.submissions);
  return (
    <Link
      to={`/teacher/assessments/${a.id}`}
      className="group flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[border-color,box-shadow,transform] duration-150 ease-snappy hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop">
      
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-ink group-hover:text-accent">{a.title}</h3>
          <p className="mt-0.5 truncate text-xs text-ink-muted">{a.subject}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>
      <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">{a.description}</p>
      <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
        {[
        ['Questions', a.questionCount],
        ['Students', a.students],
        ['Submitted', a.submissions]].
        map(([label, value]) =>
        <div key={label}>
            <dt className="text-[11px] text-ink-muted">{label}</dt>
            <dd className="tabular text-sm font-semibold text-ink">{value}</dd>
          </div>
        )}
      </dl>
      <div className="mt-auto pt-5">
        <ProgressBar value={progress} size="sm" label="Evaluated" showValue tone={progress === 100 ? 'success' : 'accent'} />
        <p className="mt-3 text-[11px] text-ink-muted">Updated {timeAgo(a.updatedAt)}</p>
      </div>
    </Link>);

}