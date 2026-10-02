import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon } from 'lucide-react';
import type { Question } from '../../types/assessment';
import { QuestionTypeBadge } from './QuestionTypeBadge';

export function QuestionCard({ question: q }: {question: Question;}) {
  return (
    <Link
      to={`/teacher/questions/${q.id}`}
      className="group flex gap-4 border-b border-line px-5 py-4 transition-colors duration-150 last:border-0 hover:bg-canvas">
      
      <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-subtle text-sm font-semibold text-ink">Q{q.number}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug text-ink">{q.text}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <QuestionTypeBadge type={q.type} />
          <span>{q.maxMarks} marks</span>
          <span aria-hidden="true">·</span>
          <span>{q.rubric.length} rubric criteria</span>
          <span aria-hidden="true">·</span>
          <span>{q.expectedConcepts.length} expected concepts</span>
        </div>
      </div>
      <ChevronRightIcon className="mt-1.5 h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>);

}