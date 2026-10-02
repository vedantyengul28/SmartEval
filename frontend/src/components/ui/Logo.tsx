import React from 'react';
import { cn } from '../../utils/cn';

interface LogoProps {
  inverted?: boolean;
  className?: string;
  showWordmark?: boolean;
}

/** Open book whose right page resolves into a checkmark — reading + verifying. */
export function LogoMark({ inverted = false, className }: {inverted?: boolean;className?: string;}) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={inverted ? 'rgba(255,255,255,0.08)' : '#0F1B2D'} />
      <path d="M7.5 10.2c2.9-1 5.8-.7 8.5 1v11.3c-2.7-1.7-5.6-2-8.5-1V10.2Z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M16 11.2c2.7-1.7 5.6-2 8.5-1v4.3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 19.6l2.4 2.4 4.6-5" fill="none" stroke="#4FD1AE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>);

}

export function Logo({ inverted = false, className, showWordmark = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark inverted={inverted} className="h-8 w-8" />
      {showWordmark &&
      <span className={cn('text-[17px] font-semibold tracking-tight', inverted ? 'text-white' : 'text-ink')}>
          Smart<span className={inverted ? 'text-[#4FD1AE]' : 'text-accent'}>Eval</span>
        </span>
      }
    </span>);

}