import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRightIcon, ClipboardListIcon } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { assessmentApi } from '../../services/assessmentApi';
import type { Assessment } from '../../types/assessment';
import { timeAgo } from '../../utils/format';
import { buttonStyles } from '../ui/Button';
import { DataTable, type Column } from '../ui/DataTable';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';
import { StatusBadge } from '../ui/StatusBadge';

export function RecentAssessmentsTable() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => assessmentApi.list({ sort: 'updated' }));

  const columns: Column<Assessment>[] = [
  {
    key: 'title',
    header: 'Assessment',
    render: (a) =>
    <div>
          <p className="font-medium text-ink">{a.title}</p>
          <p className="text-xs text-ink-muted">Updated {timeAgo(a.updatedAt)}</p>
        </div>

  },
  { key: 'subject', header: 'Subject', render: (a) => a.subject },
  { key: 'students', header: 'Students', align: 'right', render: (a) => <span className="tabular">{a.students}</span> },
  { key: 'submissions', header: 'Submissions', align: 'right', render: (a) => <span className="tabular">{a.submissions}</span> },
  {
    key: 'pending',
    header: 'Pending',
    align: 'right',
    render: (a) => {
      const pending = a.submissions - a.evaluated;
      return <span className={pending > 0 ? 'tabular font-semibold text-warning' : 'tabular text-ink-muted'}>{pending}</span>;
    }
  },
  { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
  {
    key: 'actions',
    header: 'Actions',
    align: 'right',
    render: (a) =>
    <Link
      to={a.submissions - a.evaluated > 0 ? '/teacher/evaluations' : `/teacher/assessments/${a.id}`}
      onClick={(e) => e.stopPropagation()}
      className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
      
          {a.submissions - a.evaluated > 0 ? 'Review' : 'Open'}
        </Link>

  }];


  return (
    <section aria-labelledby="recent-assessments">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="recent-assessments" className="text-[15px] font-semibold text-ink">
          Recent assessments
        </h2>
        <Link to="/teacher/assessments" className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
          All assessments
          <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      {loading && <LoadingState rows={4} />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data &&
      <DataTable
        caption="Recently updated assessments"
        columns={columns}
        rows={data.slice(0, 5)}
        rowKey={(a) => a.id}
        onRowClick={(a) => navigate(`/teacher/assessments/${a.id}`)}
        empty={<EmptyState icon={ClipboardListIcon} title="No assessments yet" description="Create your first assessment to start collecting answers." />} />

      }
    </section>);

}