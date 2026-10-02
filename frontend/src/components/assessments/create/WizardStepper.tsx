import React from 'react';
import { CheckIcon } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { ProgressBar } from '../../ui/ProgressBar';

interface WizardStepperProps {
  steps: readonly {id: string;label: string;}[];
  current: number;
  onSelect: (index: number) => void;
}

export function WizardStepper({ steps, current, onSelect }: WizardStepperProps) {
  return (
    <>
      {/* Compact progress on small screens */}
      <div className="mb-6 md:hidden">
        <p className="text-sm font-semibold text-ink">{steps[current].label}</p>
        <ProgressBar value={current + 1} max={steps.length} size="sm" className="mt-2" label="Wizard progress" />
      </div>

      <ol className="mb-8 hidden items-center md:flex" aria-label="Assessment creation steps">
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={step.id} className="flex flex-1 items-center last:flex-none">
              <button
                type="button"
                onClick={() => onSelect(i)}
                disabled={!done}
                aria-current={active ? 'step' : undefined}
                className={cn('group flex items-center gap-2.5 rounded-lg py-1 pr-2 text-left', done && 'cursor-pointer')}>
                
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200',
                    done && 'bg-accent text-white group-hover:bg-accent-hover',
                    active && 'bg-navy-900 text-white',
                    !done && !active && 'border border-line-strong bg-surface text-ink-muted'
                  )}>
                  
                  {done ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn('whitespace-nowrap text-[13px] font-medium', active ? 'text-ink' : done ? 'text-ink-soft group-hover:text-ink' : 'text-ink-muted')}>{step.label}</span>
              </button>
              {i < steps.length - 1 && <span className={cn('mx-3 h-px flex-1 transition-colors duration-200', done ? 'bg-accent' : 'bg-line-strong')} aria-hidden="true" />}
            </li>);

        })}
      </ol>
    </>);

}