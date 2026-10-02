import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import type { EvaluationDetail, EvaluationStatus } from '../../types/evaluation';
import { formatDateTime } from '../../utils/format';
import { QuestionTypeBadge } from '../assessments/QuestionTypeBadge';
import { Avatar } from '../ui/Avatar';
import { buttonStyles } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { Tooltip } from '../ui/Tooltip';

interface EvaluationHeaderProps {
  detail: EvaluationDetail;
  status: EvaluationStatus;
}

export function EvaluationHeader({ detail, status }: EvaluationHeaderProps) {
  const { submission: s, question: q, queue } = detail;

  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link to="/teacher/evaluations" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink">
          <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
          AI Evaluations
        </Link>
        {queue.position > 0 &&
        <nav className="flex items-center gap-1" aria-label="Review queue">
            <span className="tabular mr-1 text-xs text-ink-muted">
              {queue.position} of {queue.total} in queue
            </span>
            <Tooltip label="Previous in queue">
              {queue.prevId ?
            <Link to={`/teacher/evaluations/${queue.prevId}`} className={buttonStyles({ variant: 'secondary', size: 'icon-sm' })} aria-label="Previous submission">
                  <ChevronLeftIcon className="h-4 w-4" />
                </Link> :

            <span className={buttonStyles({ variant: 'secondary', size: 'icon-sm', className: 'pointer-events-none opacity-40' })} aria-hidden="true">
                  <ChevronLeftIcon className="h-4 w-4" />
                </span>
            }
            </Tooltip>
            <Tooltip label="Next in queue">
              {queue.nextId ?
            <Link to={`/teacher/evaluations/${queue.nextId}`} className={buttonStyles({ variant: 'secondary', size: 'icon-sm' })} aria-label="Next submission">
                  <ChevronRightIcon className="h-4 w-4" />
                </Link> :

            <span className={buttonStyles({ variant: 'secondary', size: 'icon-sm', className: 'pointer-events-none opacity-40' })} aria-hidden="true">
                  <ChevronRightIcon className="h-4 w-4" />
                </span>
            }
            </Tooltip>
          </nav>
        }
      </div>

      <div className="grid gap-5 rounded-xl border border-line bg-surface p-5 shadow-card lg:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-ink-soft">{s.assessmentTitle}</span>
            <span aria-hidden="true">·</span>
            <span>Question {q.number}</span>
            <QuestionTypeBadge type={q.type} />
          </div>
          <h1 className="mt-2 text-lg font-semibold leading-snug text-ink">{q.text}</h1>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div>
            <dt className="text-[11px] text-ink-muted">Maximum marks</dt>
            <dd className="tabular mt-0.5 font-semibold text-ink">{q.maxMarks}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Status</dt>
            <dd className="mt-0.5">
              <StatusBadge status={status} />
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-[11px] text-ink-muted">Student</dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <Avatar name={s.studentName} size="xs" />
              <span className="font-medium text-ink">{s.studentName}</span>
              <span className="text-xs text-ink-muted">
                {s.rollNo} · {formatDateTime(s.submittedAt)}
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </div>);

}