import {
  AwardIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  InboxIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  MessageSquareTextIcon,
  ScanSearchIcon,
  SendIcon,
  SettingsIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon } from
'lucide-react';
import type { UserRole } from '../types/user';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: number;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const teacherNav: NavSection[] = [
{
  label: 'Overview',
  items: [
  { label: 'Dashboard', to: '/teacher/dashboard', icon: LayoutDashboardIcon },
  { label: 'Assessments', to: '/teacher/assessments', icon: ClipboardListIcon },
  { label: 'Questions', to: '/teacher/questions', icon: ListChecksIcon }]

},
{
  label: 'Evaluate',
  items: [
  { label: 'Submissions', to: '/teacher/submissions', icon: InboxIcon },
  { label: 'AI Evaluations', to: '/teacher/evaluations', icon: ScanSearchIcon, badge: 6 },
  { label: 'Bulk Processing', to: '/teacher/bulk-processing', icon: LayersIcon },
  { label: 'Manual Review', to: '/teacher/manual-review', icon: TriangleAlertIcon, badge: 6 }]

},
{
  label: 'Outcomes',
  items: [
  { label: 'Results', to: '/teacher/results', icon: AwardIcon },
  { label: 'Students', to: '/teacher/students', icon: UsersIcon },
  { label: 'Analytics', to: '/teacher/analytics', icon: ChartColumnIcon },
  { label: 'Settings', to: '/teacher/settings', icon: SettingsIcon }]

}];


export const studentNav: NavSection[] = [
{
  label: 'Learning',
  items: [
  { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboardIcon },
  { label: 'My Assessments', to: '/student/assessments', icon: ClipboardListIcon },
  { label: 'Submissions', to: '/student/submissions', icon: SendIcon },
  { label: 'Results', to: '/student/results', icon: AwardIcon },
  { label: 'Feedback', to: '/student/feedback', icon: MessageSquareTextIcon }]

},
{
  label: 'Account',
  items: [{ label: 'Profile', to: '/student/profile', icon: UserIcon }]
}];


const detailTitles: {prefix: string;title: string;}[] = [
{ prefix: '/teacher/assessments/create', title: 'Create Assessment' },
{ prefix: '/teacher/assessments/', title: 'Assessment Detail' },
{ prefix: '/teacher/questions/', title: 'Question Detail' },
{ prefix: '/teacher/evaluations/', title: 'Evaluation Workspace' },
{ prefix: '/student/assessment/', title: 'Answer Submission' },
{ prefix: '/student/results/', title: 'Result Detail' }];


export function navFor(role: UserRole): NavSection[] {
  return role === 'teacher' ? teacherNav : studentNav;
}

export function resolvePageTitle(pathname: string, role: UserRole): string {
  const detail = detailTitles.find((d) => pathname.startsWith(d.prefix));
  if (detail) return detail.title;
  const item = navFor(role).
  flatMap((s) => s.items).
  find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  return item?.label ?? 'SmartEval';
}