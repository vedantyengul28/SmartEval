import React from 'react';
import { cn } from '../../utils/cn';
import { initialsOf } from '../../utils/format';

const palette = [
'bg-navy-100 text-navy-800',
'bg-accent-soft text-accent',
'bg-info-soft text-info',
'bg-warning-soft text-warning',
'bg-subtle text-ink-soft'];


interface AvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-9 w-9 text-[13px]', lg: 'h-12 w-12 text-base' };

export function Avatar({ name, size = 'sm', className }: AvatarProps) {
  const hash = Array.from(name).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', palette[hash % palette.length], sizes[size], className)}
      aria-hidden="true">
      
      {initialsOf(name)}
    </span>);

}