import React from 'react';
import { Link } from 'react-router-dom';
import type { StudentAssessment } from '../../types/assessment';
import { dueLabel, formatDate, formatMarks, toPercent } from '../../utils/format';
import { buttonStyles } from '../ui/Button';
import { ProgressBar } from '../ui/ProgressBar';
import { StatusBadge } from '../ui/StatusBadge';
import { EvaluationProgress } from './EvaluationProgress';

function actionFor(a: StudentAssessment): {label: string;to: string;variant: 'primary' | 'secondary';} {
  switch (a.status) {
    case 'In Progress':
      return { label: 'Continue answering', to: `/student/assessment/${a.assessmentId}`, variant: 'primary' };
    case 'Upcoming':
      return { label: 'Start', to: `/student/assessment/${a.assessmentId}`, variant: 'primary' };
    case 'Result Published':
      return { label: 'View result', to: `/student/results/${a.assessmentId}`, variant: 'primary' };
    default:
      return { label: 'View submission', to: `/student/assessment/${a.assessmentId}`, variant: 'secondary' };
  }
}

export function StudentAssessmentCard({ assessment: a }: {assessment: StudentAssessment;}) {
  const action = actionFor(a);
  const submitted = ['Submitted', 'Evaluating', 'Result Published'].includes(a.status);

  return (
    <article className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[border-color,box-shadow] duration-150 hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink">{a.title}</h3>
          <p className="mt-0.5 text-xs text-ink-muted">{a.subject}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>

      <div className="mt-5">
        {submitted ?
        <EvaluationProgress status={a.status} /> :

        <ProgressBar value={a.answered} max={a.totalQuestions} size="sm" label={`${a.answered} of ${a.totalQuestions} answered`} />
        }
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div className="text-xs text-ink-muted">
          {a.status === 'Result Published' && a.score !== undefined ?
          <p>
              <span className="tabular text-lg font-semibold text-ink">{formatMarks(a.score)}</span>
              <span className="tabular"> / {a.maxMarks} · {toPercent(a.score, a.maxMarks)}%</span>
            </p> :
          submitted && a.submittedAt ?
          <p>Submitted {formatDate(a.submittedAt)}</p> :

          <p className={a.status === 'In Progress' ? 'font-medium text-warning' : ''}>{dueLabel(a.dueDate)}</p>
          }
        </div>
        <Link to={action.to} className={buttonStyles({ variant: action.variant, size: 'sm' })}>
          {action.label}
        </Link>
      </div>
    </article>);

}