import { BadgeAlertIcon, CircleCheckIcon, HashIcon, ImageOffIcon, ListChecksIcon, ScanTextIcon, ServerCrashIcon, UserXIcon, type LucideIcon } from "lucide-react";
import { ExceptionType, ReviewException } from "../../types/operations";
import { cn } from "../../utils/cn";
import { timeAgo } from "../../utils/format";
export const exceptionIcons: Record<ExceptionType, LucideIcon> = {
  'Student Identification Failed': UserXIcon,
  'Missing Roll Number': HashIcon,
  'Invalid Student ID': BadgeAlertIcon,
  'Unreadable Handwriting': ScanTextIcon,
  'OCR Failure': ImageOffIcon,
  'Processing Failure': ServerCrashIcon,
  'Question Mapping Failed': ListChecksIcon
};
const severityDot = {
  high: 'bg-danger',
  medium: 'bg-warning',
  low: 'bg-ink-muted'
};
interface ExceptionListProps {
  items: ReviewException[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}
export function ExceptionList({
  items,
  selectedId,
  onSelect
}: ExceptionListProps) {
  return <ul className="divide-y divide-line">
      {items.map((item) => {
      const Icon = item.resolved ? CircleCheckIcon : exceptionIcons[item.type];
      const selected = item.id === selectedId;
      return <li key={item.id}>
            <button type="button" onClick={() => onSelect(item.id)} aria-current={selected ? 'true' : undefined} className={cn('relative flex w-full gap-3 px-4 py-3.5 text-left transition-colors duration-150', selected ? 'bg-canvas' : 'hover:bg-canvas/60')}>
              {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-navy-900" aria-hidden="true" />}
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', item.resolved ? 'text-success' : 'text-ink-soft')} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-semibold text-ink">{item.type}</p>
                  {!item.resolved && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', severityDot[item.severity])} aria-label={`${item.severity} severity`} />}
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {item.fileName} · page {item.page}
                </p>
                <p className="mt-1 line-clamp-1 text-xs text-ink-soft">{item.resolved ? item.resolution : item.problem}</p>
              </div>
              <span className="shrink-0 text-[11px] text-ink-muted">{timeAgo(item.createdAt).replace('about ', '')}</span>
            </button>
          </li>;
    })}
    </ul>;
}