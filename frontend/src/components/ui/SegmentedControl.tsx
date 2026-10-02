import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

interface Option<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: SegmentedControlProps<T>) {
  const layoutId = useId();
  return (
    <div role="tablist" aria-label={label} className={cn('inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-canvas p-0.5', className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors duration-150',
              active ? 'text-ink' : 'text-ink-muted hover:text-ink'
            )}>
            
            {active &&
            <motion.span
              layoutId={layoutId}
              className="absolute inset-0 rounded-md border border-line bg-surface shadow-card"
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} />

            }
            <span className="relative">{option.label}</span>
            {option.count !== undefined && <span className="tabular relative text-xs text-ink-muted">{option.count}</span>}
          </button>);

      })}
    </div>);

}