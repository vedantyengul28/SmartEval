import React from 'react';
import { HistoryIcon, InboxIcon, PencilLineIcon, ScanSearchIcon, SendIcon } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { dashboardApi } from '../../services/dashboardApi';
import type { ActivityType } from '../../types/operations';
import { cn } from '../../utils/cn';
import { timeAgo } from '../../utils/format';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';
import { Panel } from '../ui/Panel';

const icons: Record<ActivityType, {icon: typeof InboxIcon;className: string;}> = {
  ai: { icon: ScanSearchIcon, className: 'bg-ai-soft text-ai' },
  edit: { icon: PencilLineIcon, className: 'bg-warning-soft text-warning' },
  publish: { icon: SendIcon, className: 'bg-navy-50 text-navy-700' },
  submission: { icon: InboxIcon, className: 'bg-subtle text-ink-soft' }
};

export function ActivityTimeline() {
  const { data, loading, error, reload } = useAsync(() => dashboardApi.recentActivity());

  return (
    <Panel title="Recent activity" className="h-full">
      {loading && <LoadingState variant="list" rows={4} label="Loading activity" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && data.length === 0 && <EmptyState icon={HistoryIcon} title="No activity yet" />}
      {data && data.length > 0 &&
      <ol className="relative">
          {data.map((item, i) => {
          const style = icons[item.type];
          const Icon = style.icon;
          return (
            <li key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
                {i < data.length - 1 && <span className="absolute left-[13px] top-8 h-[calc(100%-24px)] w-px bg-line" aria-hidden="true" />}
                <span className={cn('relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full', style.className)}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-[13px] font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{item.detail}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">{timeAgo(item.createdAt)}</p>
                </div>
              </li>);

        })}
        </ol>
      }
    </Panel>);

}