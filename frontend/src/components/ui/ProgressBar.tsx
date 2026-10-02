import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

type Tone = 'accent' | 'ai' | 'navy' | 'warning' | 'danger' | 'success';

const tones: Record<Tone, string> = {
  accent: 'bg-accent',
  ai: 'bg-ai',
  navy: 'bg-navy-800',
  warning: 'bg-warning',
  danger: 'bg-danger',
  success: 'bg-success'
};

interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  showValue?: boolean;
  className?: string;
}

export function ProgressBar({ value, max = 100, tone = 'accent', size = 'md', label, showValue, className }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, max === 0 ? 0 : value / max * 100));
  return (
    <div className={className}>
      {(label || showValue) &&
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          {label && <span className="text-ink-muted">{label}</span>}
          {showValue && <span className="tabular font-medium text-ink">{Math.round(pct)}%</span>}
        </div>
      }
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
        className={cn('w-full overflow-hidden rounded-full bg-subtle', size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-2.5' : 'h-2')}>
        
        <motion.div
          className={cn('h-full rounded-full', tones[tone])}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} />
        
      </div>
    </div>);

}