import React from 'react';
import { motion } from 'framer-motion';
import { CheckIcon, LoaderCircleIcon } from 'lucide-react';
import type { BulkStage, StageStatus } from '../../types/operations';
import { cn } from '../../utils/cn';

function statusFor(stages: BulkStage[], index: number, pct: number): StageStatus {
  const stage = stages[index];
  if (pct >= stage.completeAt && (stage.completeAt < 100 || pct >= 100)) return 'complete';
  const firstIncomplete = stages.findIndex((s) => !(pct >= s.completeAt && (s.completeAt < 100 || pct >= 100)));
  return firstIncomplete === index ? 'active' : 'pending';
}

export function ProcessingTimeline({ stages, percent, paused }: {stages: BulkStage[];percent: number;paused: boolean;}) {
  return (
    <ol aria-label="Processing stages">
      {stages.map((stage, i) => {
        const status = statusFor(stages, i, percent);
        const last = i === stages.length - 1;
        return (
          <li key={stage.id} className="relative flex gap-3 pb-5 last:pb-0">
            {!last &&
            <span className="absolute left-[11px] top-7 h-[calc(100%-22px)] w-px bg-line" aria-hidden="true">
                <motion.span
                className="block w-px bg-accent"
                initial={false}
                animate={{ height: status === 'complete' ? '100%' : '0%' }}
                transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} />
              
              </span>
            }
            <span
              className={cn(
                'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                status === 'complete' && 'bg-accent text-white',
                status === 'active' && 'border-2 border-accent bg-surface text-accent',
                status === 'pending' && 'border border-line-strong bg-surface'
              )}>
              
              {status === 'complete' && <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              {status === 'active' && <LoaderCircleIcon className={cn('h-3.5 w-3.5', !paused && 'animate-spin')} aria-hidden="true" />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn('text-[13px] font-medium', status === 'pending' ? 'text-ink-muted' : 'text-ink')}>
                {stage.label}
                <span className="sr-only"> — {status}</span>
              </p>
              <p className="text-xs text-ink-muted">{status === 'active' && paused ? 'Paused' : stage.detail}</p>
            </div>
          </li>);

      })}
    </ol>);

}