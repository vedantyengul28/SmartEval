import React from 'react';
import { CircleAlertIcon, CircleCheckIcon } from 'lucide-react';
import type { QuestionDraft } from '../../../types/assessment';
import { cn } from '../../../utils/cn';

interface QuestionPickerProps {
  questions: QuestionDraft[];
  selectedId: string;
  onSelect: (id: string) => void;
  isComplete: (q: QuestionDraft) => boolean;
  hasError: (q: QuestionDraft) => boolean;
}

/** Vertical question list used by the model-answer and rubric steps. */
export function QuestionPicker({ questions, selectedId, onSelect, isComplete, hasError }: QuestionPickerProps) {
  return (
    <nav aria-label="Questions" className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
      {questions.map((q, i) => {
        const selected = q.id === selectedId;
        const error = hasError(q);
        const complete = isComplete(q);
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => onSelect(q.id)}
            aria-current={selected ? 'true' : undefined}
            className={cn(
              'flex min-w-[200px] items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-[border-color,background-color] duration-150 lg:min-w-0',
              selected ? 'border-navy-900 bg-surface shadow-card' : 'border-line bg-canvas hover:border-line-strong'
            )}>
            
            <span className="tabular mt-px text-xs font-semibold text-ink-muted">Q{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[13px] leading-snug text-ink">{q.text || 'Untitled question'}</span>
              <span className="mt-0.5 block text-[11px] text-ink-muted">{q.maxMarks} marks</span>
            </span>
            {error ?
            <CircleAlertIcon className="h-4 w-4 shrink-0 text-danger" aria-label="Needs attention" /> :
            complete ?
            <CircleCheckIcon className="h-4 w-4 shrink-0 text-success" aria-label="Complete" /> :
            null}
          </button>);

      })}
    </nav>);

}