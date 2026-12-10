import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function formatDate(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy');
}

export function formatDateTime(iso: string): string {
  return format(parseISO(iso), 'd MMM, h:mm a');
}

export function timeAgo(iso: string): string {
  return formatDistanceToNow(parseISO(iso), { addSuffix: true });
}

export function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function toPercent(value: number, total: number): number {
  return total === 0 ? 0 : Math.round(value / total * 100);
}

export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function dueLabel(iso: string | null | undefined): string {
  if (!iso) return 'No deadline';
  const days = Math.ceil((parseISO(iso).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return `Closed ${formatDate(iso)}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initialsOf(name: string): string {
  return name.
  replace(/^(Dr\.|Prof\.)\s*/i, '').
  split(/\s+/).
  filter(Boolean).
  slice(0, 2).
  map((part) => part[0]?.toUpperCase() ?? '').
  join('');
}

export const questionTypeLabel: Record<string, string> = {
  text: 'Text answer',
  handwritten: 'Handwritten',
  programming: 'Programming'
};