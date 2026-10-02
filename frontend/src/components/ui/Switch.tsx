import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

interface SwitchProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ id, checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <label htmlFor={id} className={cn('text-sm font-medium text-ink', disabled && 'text-ink-soft')}>
          {label}
        </label>
        {description && <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
          checked ? 'bg-accent' : 'bg-line-strong'
        )}>
        
        <motion.span
          className="block h-4 w-4 rounded-full bg-white shadow-sm"
          initial={false}
          animate={{ x: checked ? 18 : 2 }}
          transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }} />
        
      </button>
    </div>);

}