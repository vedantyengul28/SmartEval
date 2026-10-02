import React, { type ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type BadgeTone = 'neutral' | 'accent' | 'ai' | 'success' | 'warning' | 'danger' | 'info' | 'navy';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-soft ring-line',
  accent: 'bg-accent-soft text-accent ring-accent/20',
  ai: 'bg-ai-soft text-ai ring-ai/20',
  success: 'bg-success-soft text-success ring-success/20',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/20',
  info: 'bg-info-soft text-info ring-info/20',
  navy: 'bg-navy-50 text-navy-800 ring-navy-200'
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, icon, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        tones[tone],
        className
      )}>
      
      {icon}
      {children}
    </span>);

}