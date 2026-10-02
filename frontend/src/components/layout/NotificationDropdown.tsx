import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BellIcon, BellOffIcon, CircleCheckIcon, CircleXIcon, EyeIcon, SendIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAsync } from '../../hooks/useAsync';
import { useClickOutside } from '../../hooks/useClickOutside';
import { dashboardApi } from '../../services/dashboardApi';
import type { AppNotification } from '../../types/operations';
import type { UserRole } from '../../types/user';
import { cn } from '../../utils/cn';
import { timeAgo } from '../../utils/format';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { LoadingState } from '../ui/LoadingState';

const typeStyles = {
  review: { icon: EyeIcon, className: 'bg-warning-soft text-warning' },
  success: { icon: CircleCheckIcon, className: 'bg-success-soft text-success' },
  info: { icon: SendIcon, className: 'bg-navy-50 text-navy-700' },
  error: { icon: CircleXIcon, className: 'bg-danger-soft text-danger' }
};

export function NotificationDropdown({ role }: {role: UserRole;}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data, loading, error, reload, setData } = useAsync(() => dashboardApi.notifications(role), [role]);

  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  const unread = data?.filter((n) => !n.read).length ?? 0;

  const markAllRead = async () => {
    setData((prev) => prev?.map((n) => ({ ...n, read: true })) ?? null);
    await dashboardApi.markAllRead(role);
    toast.success('All notifications marked as read');
  };

  const openNotification = (n: AppNotification) => {
    setData((prev) => prev?.map((item) => item.id === n.id ? { ...item, read: true } : item) ?? null);
    setOpen(false);
    navigate(n.href);
  };

  return (
    <div ref={ref} className="relative">
      <Button
        size="icon"
        variant="ghost"
        className="relative"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}>
        
        <BellIcon className="h-[18px] w-[18px]" />
        {unread > 0 &&
        <span className="tabular absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {unread}
          </span>
        }
      </Button>

      <AnimatePresence>
        {open &&
        <motion.div
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          style={{ transformOrigin: 'top right' }}
          className="absolute right-0 top-full z-50 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">Notifications</h2>
              {unread > 0 &&
            <button type="button" onClick={() => void markAllRead()} className="text-xs font-medium text-accent hover:underline">
                  Mark all as read
                </button>
            }
            </div>
            <div className="max-h-[400px] overflow-y-auto">
              {loading &&
            <div className="p-4">
                  <LoadingState variant="list" rows={3} label="Loading notifications" />
                </div>
            }
              {error &&
            <div className="p-4 text-sm text-ink-soft">
                  Couldn't load notifications.{' '}
                  <button type="button" onClick={() => void reload()} className="font-medium text-accent hover:underline">
                    Retry
                  </button>
                </div>
            }
              {data && data.length === 0 && <EmptyState icon={BellOffIcon} title="You're all caught up" description="New review requests and processing updates will appear here." />}
              {data && data.length > 0 &&
            <ul>
                  {data.map((n) => {
                const style = typeStyles[n.type];
                const Icon = style.icon;
                return (
                  <li key={n.id}>
                        <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className="flex w-full gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-0 hover:bg-canvas">
                      
                          <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', style.className)}>
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cn('block text-[13px] text-ink', !n.read && 'font-semibold')}>{n.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-ink-muted">{n.description}</span>
                            <span className="mt-1 block text-[11px] text-ink-muted">{timeAgo(n.createdAt)}</span>
                          </span>
                          {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                        </button>
                      </li>);

              })}
                </ul>
            }
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}