import React from 'react';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';
import type { Question } from '../../types/assessment';
import { cn } from '../../utils/cn';
import { questionTypeLabel } from '../../utils/format';
import { questionTypeIcons } from '../assessments/QuestionTypeBadge';

interface QuestionNavigatorProps {
  questions: Question[];
  activeIndex: number;
  onSelect: (index: number) => void;
  isAnswered: (q: Question) => boolean;
}

export function QuestionNavigator({ questions, activeIndex, onSelect, isAnswered }: QuestionNavigatorProps) {
  return (
    <nav aria-label="Questions" className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
      {questions.map((q, i) => {
        const Icon = questionTypeIcons[q.type];
        const answered = isAnswered(q);
        const active = i === activeIndex;
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => onSelect(i)}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex min-w-[180px] items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-[border-color,background-color] duration-150 lg:min-w-0',
              active ? 'border-navy-900 bg-surface shadow-card' : 'border-line bg-surface/60 hover:border-line-strong'
            )}>
            
            <Icon className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink">Question {i + 1}</span>
              <span className="block text-[11px] text-ink-muted">
                {questionTypeLabel[q.type]} · {q.maxMarks} marks
              </span>
            </span>
            {answered ? <CircleCheckIcon className="h-4 w-4 shrink-0 text-success" aria-label="Answered" /> : <CircleIcon className="h-4 w-4 shrink-0 text-line-strong" aria-label="Not answered" />}
          </button>);

      })}
    </nav>);

}