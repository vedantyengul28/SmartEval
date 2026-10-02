import React from 'react';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { formatMarks } from '../../utils/format';
import { Button } from '../ui/Button';

interface MarksEditorProps {
  value: number;
  onChange: (value: number) => void;
  max: number;
  suggested: number | null;
  delta: number | null;
  disabled?: boolean;
  error?: string | null;
}

export function MarksEditor({ value, onChange, max, suggested, delta, disabled, error }: MarksEditorProps) {
  const step = (d: number) => onChange(Math.min(max, Math.max(0, Math.round((value + d) * 2) / 2)));
  return (
    <div>
      <label htmlFor="final-marks" className="text-[13px] font-medium text-ink">
        Final marks
      </label>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        <div className={cn('flex items-center rounded-lg border bg-surface shadow-card', error ? 'border-danger' : 'border-line', disabled && 'bg-canvas')}>
          <Button size="icon" variant="ghost" onClick={() => step(-0.5)} disabled={disabled || value <= 0} aria-label="Decrease by 0.5" className="rounded-r-none">
            <MinusIcon className="h-4 w-4" />
          </Button>
          <input
            id="final-marks"
            type="number"
            min={0}
            max={max}
            step={0.5}
            value={value}
            disabled={disabled}
            aria-invalid={!!error || undefined}
            onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
            className="tabular h-9 w-16 border-x border-line bg-transparent text-center text-lg font-semibold text-ink focus:outline-none disabled:text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
          
          <Button size="icon" variant="ghost" onClick={() => step(0.5)} disabled={disabled || value >= max} aria-label="Increase by 0.5" className="rounded-l-none">
            <PlusIcon className="h-4 w-4" />
          </Button>
        </div>
        <span className="tabular text-sm text-ink-muted">/ {max}</span>
        {suggested !== null && delta !== null &&
        <span
          className={cn(
            'tabular rounded-md px-2 py-0.5 text-xs font-medium',
            delta === 0 ? 'bg-ai-soft text-ai' : delta > 0 ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'
          )}>
          
            {delta === 0 ? 'Same as AI' : `${delta > 0 ? '+' : '−'}${formatMarks(Math.abs(delta))} vs AI (${formatMarks(suggested)})`}
          </span>
        }
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>);

}