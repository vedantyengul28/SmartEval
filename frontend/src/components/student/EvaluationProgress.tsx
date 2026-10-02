import React from 'react';
import { CheckIcon } from 'lucide-react';
import type { StudentAssessmentStatus } from '../../types/assessment';
import { cn } from '../../utils/cn';

const steps = ['Submitted', 'AI evaluated', 'Teacher review', 'Published'];

function reached(status: StudentAssessmentStatus): number {
  if (status === 'Result Published') return 4;
  if (status === 'Evaluating') return 2;
  if (status === 'Submitted') return 1;
  return 0;
}

/** Shows students where their answer is in the AUTOMATE → ASSIST → VERIFY → APPROVE flow. */
export function EvaluationProgress({ status }: {status: StudentAssessmentStatus;}) {
  const done = reached(status);
  return (
    <ol className="flex items-center gap-1.5" aria-label="Evaluation progress">
      {steps.map((step, i) => {
        const complete = i < done;
        const current = i === done && done < 4;
        return (
          <li key={step} className="flex flex-1 flex-col gap-1.5">
            <span className={cn('h-1 rounded-full', complete ? 'bg-accent' : current ? 'bg-accent/30' : 'bg-subtle')} />
            <span className={cn('flex items-center gap-1 text-[11px]', complete ? 'text-ink-soft' : current ? 'font-medium text-ink' : 'text-ink-muted')}>
              {complete && <CheckIcon className="h-3 w-3 text-accent" aria-hidden="true" />}
              {step}
              <span className="sr-only">{complete ? ' — done' : current ? ' — in progress' : ' — pending'}</span>
            </span>
          </li>);

      })}
    </ol>);

}