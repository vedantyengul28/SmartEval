import React from 'react';
import { ArrowRightIcon, CheckIcon, ScanSearchIcon, UserCheckIcon } from 'lucide-react';
import type { QuestionResult } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { formatMarks } from '../../utils/format';
import { QuestionTypeBadge } from '../assessments/QuestionTypeBadge';

export function ResultQuestionCard({ result: r, teacherName }: {result: QuestionResult;teacherName: string;}) {
  const changed = r.aiSuggested !== r.teacherFinal;
  return (
    <article className="rounded-xl border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-semibold text-ink">Question {r.questionNumber}</span>
            <QuestionTypeBadge type={r.questionType} />
          </div>
          <h3 className="mt-2 text-[15px] font-medium leading-snug text-ink">{r.questionText}</h3>
        </div>
        <p className="tabular text-2xl font-semibold text-ink">
          {formatMarks(r.teacherFinal)}
          <span className="text-base font-normal text-ink-muted"> / {r.maxMarks}</span>
        </p>
      </header>

      <div className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-canvas px-4 py-3 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <ScanSearchIcon className="h-3.5 w-3.5 text-ai" aria-hidden="true" />
            AI suggested <span className="tabular font-medium text-ai">{formatMarks(r.aiSuggested)} / {r.maxMarks}</span>
          </span>
          <ArrowRightIcon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 text-ink">
            <UserCheckIcon className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            Teacher final <span className="tabular font-semibold">{formatMarks(r.teacherFinal)} / {r.maxMarks}</span>
          </span>
          <span className={cn('ml-auto text-xs', changed ? 'font-medium text-ink-soft' : 'text-ink-muted')}>
            {changed ? `Adjusted by ${teacherName}` : `Confirmed by ${teacherName}`}
          </span>
        </div>

        <div>
          <h4 className="text-xs font-medium text-ink-muted">Feedback</h4>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink">“{r.feedback}”</p>
          {r.teacherComment &&
          <p className="mt-3 border-l-2 border-navy-900 pl-3 text-[13px] leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{teacherName}:</span> {r.teacherComment}
            </p>
          }
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className="text-xs font-medium text-ink-muted">What you covered</h4>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {r.matchedConcepts.map((c) =>
              <li key={c} className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                  <CheckIcon className="h-3 w-3" aria-hidden="true" />
                  {c}
                </li>
              )}
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-medium text-ink-muted">To revisit</h4>
            {r.missingConcepts.length ?
            <ul className="mt-2 flex flex-wrap gap-1.5">
                {r.missingConcepts.map((c) =>
              <li key={c} className="rounded-md bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                    {c}
                  </li>
              )}
              </ul> :

            <p className="mt-2 text-[13px] text-ink-muted">Nothing — well done.</p>
            }
          </div>
        </div>
      </div>
    </article>);

}