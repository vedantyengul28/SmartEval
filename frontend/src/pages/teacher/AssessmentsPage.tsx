import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardListIcon, LayoutGridIcon, ListIcon, PlusIcon } from 'lucide-react';
import { AssessmentCard } from '../../components/assessments/AssessmentCard';
import { Button, buttonStyles } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SearchBar } from '../../components/ui/SearchBar';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Tooltip } from '../../components/ui/Tooltip';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { assessmentApi } from '../../services/assessmentApi';
import type { Assessment, AssessmentSort, AssessmentStatus } from '../../types/assessment';
import { cn } from '../../utils/cn';
import { timeAgo, toPercent } from '../../utils/format';

const statuses: (AssessmentStatus | 'All')[] = ['All', 'Draft', 'Active', 'Processing', 'Completed', 'Published'];

export function AssessmentsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [subject, setSubject] = useState('All');
  const [status, setStatus] = useState<AssessmentStatus | 'All'>('All');
  const [sort, setSort] = useState<AssessmentSort>('updated');
  const [view, setView] = useState<'table' | 'grid'>('table');

  const { data, loading, error, reload } = useAsync(
    () => assessmentApi.list({ search: debouncedSearch, subject, status, sort }),
    [debouncedSearch, subject, status, sort]
  );
  const { data: subjects } = useAsync(() => assessmentApi.subjects());

  const filtered = !!debouncedSearch || subject !== 'All' || status !== 'All';
  const clearFilters = () => {
    setSearch('');
    setSubject('All');
    setStatus('All');
  };

  const columns: Column<Assessment>[] = [
  {
    key: 'title',
    header: 'Assessment',
    sortValue: (a) => a.title,
    render: (a) =>
    <div className="max-w-[280px]">
          <p className="truncate font-medium text-ink">{a.title}</p>
          <p className="truncate text-xs text-ink-muted">{a.description}</p>
        </div>

  },
  { key: 'subject', header: 'Subject', sortValue: (a) => a.subject, render: (a) => a.subject },
  { key: 'questions', header: 'Questions', align: 'right', render: (a) => <span className="tabular">{a.questionCount}</span> },
  { key: 'students', header: 'Students', align: 'right', render: (a) => <span className="tabular">{a.students}</span> },
  { key: 'submissions', header: 'Submissions', align: 'right', sortValue: (a) => a.submissions, render: (a) => <span className="tabular">{a.submissions}</span> },
  {
    key: 'progress',
    header: 'Progress',
    sortValue: (a) => toPercent(a.evaluated, a.submissions),
    render: (a) => {
      const pct = toPercent(a.evaluated, a.submissions);
      return (
        <div className="flex w-32 items-center gap-2">
            <ProgressBar value={pct} size="sm" className="flex-1" tone={pct === 100 ? 'success' : 'accent'} label={`${a.title} evaluated`} />
            <span className="tabular w-9 text-right text-xs text-ink-muted">{pct}%</span>
          </div>);

    }
  },
  { key: 'status', header: 'Status', sortValue: (a) => a.status, render: (a) => <StatusBadge status={a.status} /> },
  { key: 'updated', header: 'Last updated', sortValue: (a) => a.updatedAt, render: (a) => <span className="whitespace-nowrap text-xs">{timeAgo(a.updatedAt)}</span> }];


  const empty =
  <EmptyState
    icon={ClipboardListIcon}
    title={filtered ? 'No assessments match these filters' : 'No assessments yet'}
    description={filtered ? 'Try a different subject or status, or clear the filters.' : 'Create an assessment to start collecting student answers.'}
    action={
    filtered ?
    <Button onClick={clearFilters}>Clear filters</Button> :

    <Link to="/teacher/assessments/create" className={buttonStyles({ variant: 'primary' })}>
            Create assessment
          </Link>

    } />;



  return (
    <>
      <PageHeader
        title="Assessments"
        description="Every assessment you've created, from draft to published results."
        actions={
        <Link to="/teacher/assessments/create" className={buttonStyles({ variant: 'primary' })}>
            <PlusIcon className="h-4 w-4" aria-hidden="true" />
            Create assessment
          </Link>
        } />
      

      <div className="mb-4 flex flex-col gap-3">
        <SegmentedControl label="Filter by status" value={status} onChange={setStatus} options={statuses.map((s) => ({ value: s, label: s }))} className="self-start" />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchBar value={search} onChange={setSearch} placeholder="Search by name or subject" className="sm:w-72" label="Search assessments" />
          <Select aria-label="Filter by subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="sm:w-60">
            <option value="All">All subjects</option>
            {subjects?.map((s) =>
            <option key={s} value={s}>
                {s}
              </option>
            )}
          </Select>
          <Select aria-label="Sort assessments" value={sort} onChange={(e) => setSort(e.target.value as AssessmentSort)} className="sm:w-48">
            <option value="updated">Recently updated</option>
            <option value="name">Name (A–Z)</option>
            <option value="progress">Evaluation progress</option>
          </Select>
          <div className="flex rounded-lg border border-line bg-surface p-0.5 sm:ml-auto">
            {([
            ['table', ListIcon, 'Table view'],
            ['grid', LayoutGridIcon, 'Card view']] as
            const).map(([value, Icon, label]) =>
            <Tooltip key={value} label={label}>
                <button
                type="button"
                aria-label={label}
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cn('rounded-md p-1.5 transition-colors', view === value ? 'bg-subtle text-ink' : 'text-ink-muted hover:text-ink')}>
                
                  <Icon className="h-4 w-4" />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      {loading && <LoadingState variant={view === 'grid' ? 'cards' : 'table'} rows={6} label="Loading assessments" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data &&
      !loading && (
      view === 'table' ?
      <DataTable caption="Assessments" columns={columns} rows={data} rowKey={(a) => a.id} onRowClick={(a) => navigate(`/teacher/assessments/${a.id}`)} pageSize={8} empty={empty} /> :
      data.length === 0 ?
      <div className="rounded-xl border border-line bg-surface">{empty}</div> :

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((a) =>
        <AssessmentCard key={a.id} assessment={a} />
        )}
          </div>)
      }
    </>);

}