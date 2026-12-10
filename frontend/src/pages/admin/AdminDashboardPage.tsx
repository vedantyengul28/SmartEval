import { BookOpenIcon, ClipboardListIcon, InboxIcon, LayersIcon, ShieldCheckIcon, UsersIcon } from 'lucide-react';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { useAsync } from '../../hooks/useAsync';
import { adminApi, type AdminOverview } from '../../services/adminApi';
import type { UserRole } from '../../types/user';
import { cn } from '../../utils/cn';

const ROLE_LABEL: Record<UserRole, string> = {
  teacher: 'Teachers',
  student: 'Students',
  staff: 'Non-teaching staff',
  admin: 'Administrators',
};

export function AdminDashboardPage() {
  const { data, loading, error, reload } = useAsync(() => adminApi.overview());

  const cards = (o: AdminOverview) => [
  { label: 'Accounts', value: o.users, icon: UsersIcon },
  { label: 'Subjects', value: o.subjects, icon: BookOpenIcon },
  { label: 'Assessments', value: o.assessments, icon: ClipboardListIcon },
  { label: 'Submissions', value: o.submissions, icon: InboxIcon },
  { label: 'Bulk jobs', value: o.bulkJobs, icon: LayersIcon }];

  return (
    <>
      <PageHeader title="Platform overview" description="Accounts, subjects and activity across SmartEval." />
      {loading && <LoadingState rows={5} label="Loading overview" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5 [&>*]:bg-surface">
            {cards(data).map((c) =>
          <div key={c.label} className="px-5 py-4">
                <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                  <c.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {c.label}
                </div>
                <p className="tabular mt-1.5 text-2xl font-semibold tracking-tight text-ink">{c.value}</p>
              </div>
          )}
          </div>

          <Panel className="mt-6" title="Accounts by role" description="Distribution of users across the four SmartEval roles.">
            <ul className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(ROLE_LABEL) as UserRole[]).map((role) =>
            <li key={role} className="flex items-center gap-3 rounded-lg border border-line bg-canvas px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
                    <ShieldCheckIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex-1">
                    <p className="text-[13px] font-medium text-ink">{ROLE_LABEL[role]}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
                      <div
                    className={cn('h-full rounded-full bg-accent')}
                    style={{ width: `${data.users ? Math.round((data.byRole[role] / data.users) * 100) : 0}%` }} />
                    
                    </div>
                  </div>
                  <span className="tabular text-lg font-semibold text-ink">{data.byRole[role]}</span>
                </li>
            )}
            </ul>
          </Panel>
        </>
      }
    </>);

}
