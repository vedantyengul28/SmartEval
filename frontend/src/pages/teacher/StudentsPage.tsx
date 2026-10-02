import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UsersIcon } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { buttonStyles } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { studentApi } from '../../services/studentApi';
import type { Student } from '../../types/user';
import { cn } from '../../utils/cn';

export function StudentsPage() {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const { data, loading, error, reload } = useAsync(() => studentApi.list(debounced), [debounced]);

  const columns: Column<Student>[] = [
  {
    key: 'name',
    header: 'Student',
    sortValue: (s) => s.name,
    render: (s) =>
    <div className="flex items-center gap-2.5">
          <Avatar name={s.name} size="sm" />
          <div>
            <p className="font-medium text-ink">{s.name}</p>
            <p className="text-xs text-ink-muted">{s.email}</p>
          </div>
        </div>

  },
  { key: 'roll', header: 'Roll No', sortValue: (s) => s.rollNo, render: (s) => <span className="tabular font-mono text-[13px]">{s.rollNo}</span> },
  { key: 'division', header: 'Division', sortValue: (s) => s.division, render: (s) => s.division },
  {
    key: 'avg',
    header: 'Average score',
    sortValue: (s) => s.averageScore,
    render: (s) =>
    <div className="flex w-32 items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
            <div className={cn('h-full rounded-full', s.averageScore >= 75 ? 'bg-success' : s.averageScore >= 60 ? 'bg-accent' : 'bg-warning')} style={{ width: `${s.averageScore}%` }} />
          </div>
          <span className="tabular w-9 text-right text-xs">{s.averageScore}%</span>
        </div>

  },
  { key: 'subs', header: 'Submissions', align: 'right', sortValue: (s) => s.submissions, render: (s) => <span className="tabular">{s.submissions}</span> },
  {
    key: 'pending',
    header: 'Pending review',
    align: 'right',
    sortValue: (s) => s.pendingReviews,
    render: (s) => <span className={s.pendingReviews ? 'tabular font-semibold text-warning' : 'tabular text-ink-muted'}>{s.pendingReviews}</span>
  },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (s) =>
    <Link to={`/teacher/submissions?q=${encodeURIComponent(s.name)}`} className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
          Submissions
        </Link>

  }];


  return (
    <>
      <PageHeader title="Students" description="TE Computer Engineering · Divisions A and B." />
      <SearchBar value={search} onChange={setSearch} placeholder="Search by name or roll number" className="mb-4 sm:w-80" label="Search students" />
      {loading && <LoadingState rows={8} label="Loading students" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable caption="Class roster" columns={columns} rows={data} rowKey={(s) => s.id} pageSize={12} empty={<EmptyState icon={UsersIcon} title="No students found" description="Check the spelling or roll number." />} />
      }
    </>);

}