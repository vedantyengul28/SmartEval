import React from 'react';
import { CircleAlertIcon, RotateCwIcon } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center rounded-xl border border-danger/20 bg-danger-soft/50 px-6 py-12 text-center', className)}>
      <CircleAlertIcon className="h-6 w-6 text-danger" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-soft">{message}</p>
      {onRetry &&
      <Button className="mt-5" size="sm" onClick={onRetry} leftIcon={<RotateCwIcon className="h-3.5 w-3.5" />}>
          Try again
        </Button>
      }
    </div>);

}