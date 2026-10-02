import React from 'react';
import { Skeleton } from './Skeleton';

interface LoadingStateProps {
  variant?: 'table' | 'cards' | 'list' | 'panel' | 'workspace';
  rows?: number;
  label?: string;
}

/** Skeleton placeholders shaped like the content they replace. */
export function LoadingState({ variant = 'table', rows = 5, label = 'Loading' }: LoadingStateProps) {
  return (
    <div role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {variant === 'table' &&
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex gap-6 border-b border-line bg-canvas px-5 py-3">
            {['w-32', 'w-20', 'w-14', 'w-16'].map((w) =>
          <Skeleton key={w} className={`h-3 ${w}`} />
          )}
          </div>
          {Array.from({ length: rows }).map((_, i) =>
        <div key={i} className="flex items-center gap-6 border-b border-line px-5 py-4 last:border-0">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-4 w-1/6" />
              <Skeleton className="h-4 w-1/12" />
              <Skeleton className="ml-auto h-6 w-20 rounded-md" />
            </div>
        )}
        </div>
      }
      {variant === 'cards' &&
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: rows }).map((_, i) =>
        <div key={i} className="rounded-xl border border-line bg-surface p-5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/3" />
              <Skeleton className="mt-6 h-2 w-full rounded-full" />
              <div className="mt-5 flex justify-between">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
        )}
        </div>
      }
      {variant === 'list' &&
      <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) =>
        <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
        )}
        </div>
      }
      {variant === 'panel' &&
      <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-48 w-full" />
        </div>
      }
      {variant === 'workspace' &&
      <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-[520px] rounded-xl" />
            <Skeleton className="h-[520px] rounded-xl" />
          </div>
        </div>
      }
    </div>);

}