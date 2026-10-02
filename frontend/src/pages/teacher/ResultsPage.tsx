import React, { useMemo, useState } from 'react';
import { AwardIcon, DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { assessmentApi } from '../../services/assessmentApi';
import { resultApi } from '../../services/resultApi';
import type { EvaluationStatus, ResultFilters, ResultRecord } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { downloadCsv } from '../../utils/csv';
import { formatDate, formatMarks, toPercent } from '../../utils/format';

export function ResultsPage() {
  const [assessmentId, setAssessmentId] = useState('All');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [status, setStatus] = useState<EvaluationStatus | 'All'>('All');
  const [range, setRange] = useState<NonNullable<ResultFilters['range']>>('all');
  const [exporting, setExporting] = useState(false);

  const { data, loading, error, reload } = useAsync(() => resultApi.list({ assessmentId, search: debounced, status, range }), [assessmentId, debounced, status, range]);
  const { data: assessments } = useAsync(() => assessmentApi.list());

  const summary = useMemo(() => {
    const rows = data ?? [];
    const finalised = rows.filter((r) => r.status === 'Approved' || r.status === 'Published');
    const avg = finalised.length ? finalised.reduce((s, r) => s + toPercent(r.marks, r.maxMarks), 0) / finalised.length : 0;
    return { total: rows.length, finalised: finalised.length, avg: Math.round(avg), awaiting: rows.length - finalised.length };
  }, [data]);

  const exportCsv = async () => {
    if (!data?.length) return;
    setExporting(true);
    await new Promise((r) => setTimeout(r, 500));
    downloadCsv(
      'smarteval-results.csv',
      ['Student', 'Roll No', 'Assessment', 'Marks', 'Max', 'Percentage', 'Status', 'Reviewed by', 'Date'],
      data.map((r) => [r.studentName, r.rollNo, r.assessmentTitle, r.marks, r.maxMarks, `${toPercent(r.marks, r.maxMarks)}%`, r.status, r.reviewedBy ?? '—', formatDate(r.date)])
    );
    setExporting(false);
    toast.success('Export ready', { description: `${data.length} results downloaded as CSV (generated in your browser).` });
  };

  const columns: Column<ResultRecord>[] = [
  {
    key: 'student',
    header: 'Student',
    sortValue: (r) => r.studentName,
    render: (r) =>
    <div>
          <p className="font-medium text-ink">{r.studentName}</p>
          <p className="text-xs text-ink-muted">{r.rollNo}</p>
        </div>

  },
  { key: 'assessment', header: 'Assessment', sortValue: (r) => r.assessmentTitle, render: (r) => r.assessmentTitle },
  { key: 'marks', header: 'Marks', align: 'right', sortValue: (r) => r.marks, render: (r) => <span className="tabular font-semibold text-ink">{formatMarks(r.marks)} <span className="font-normal text-ink-muted">/ {r.maxMarks}</span></span> },
  {
    key: 'pct',
    header: 'Percentage',
    sortValue: (r) => r.marks / r.maxMarks,
    render: (r) => {
      const pct = toPercent(r.marks, r.maxMarks);
      return (
        <div className="flex w-28 items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
              <div className={cn('h-full rounded-full', pct >= 75 ? 'bg-success' : pct >= 50 ? 'bg-accent' : 'bg-warning')} style={{ width: `${pct}%` }} />
            </div>
            <span className="tabular w-9 text-right text-xs">{pct}%</span>
          </div>);

    }
  },
  { key: 'status', header: 'Evaluation status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
  { key: 'reviewed', header: 'Reviewed by', render: (r) => r.reviewedBy ? <span className="whitespace-nowrap">{r.reviewedBy}</span> : <span className="text-ink-muted">Not yet reviewed</span> },
  { key: 'date', header: 'Date', sortValue: (r) => r.date, render: (r) => <span className="whitespace-nowrap text-xs">{formatDate(r.date)}</span> }];


  return (
    <>
      <PageHeader
        title="Results"
        description="Marks per student and assessment. Only approved results can be published to students."
        actions={
        <Button variant="secondary" onClick={() => void exportCsv()} loading={exporting} disabled={!data?.length} leftIcon={<DownloadIcon className="h-4 w-4" />}>
            Export CSV
          </Button>
        }
        meta={
        data &&
        <>
              <span><strong className="tabular font-semibold text-ink">{summary.total}</strong> results</span>
              <span><strong className="tabular font-semibold text-ink">{summary.avg}%</strong> average of finalised</span>
              <span><strong className="tabular font-semibold text-warning">{summary.awaiting}</strong> awaiting teacher review</span>
            </>

        } />
      
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[240px_1fr_200px_170px]">
        <Select aria-label="Filter by assessment" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
          <option value="All">All assessments</option>
          {assessments?.map((a) =>
          <option key={a.id} value={a.id}>
              {a.title}
            </option>
          )}
        </Select>
        <SearchBar value={search} onChange={setSearch} placeholder="Search student or roll no." label="Search students" />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as EvaluationStatus | 'All')}>
          <option value="All">All statuses</option>
          {(['Published', 'Approved', 'Needs Review', 'AI Evaluated'] as EvaluationStatus[]).map((s) =>
          <option key={s} value={s}>
              {s}
            </option>
          )}
        </Select>
        <Select aria-label="Filter by date" value={range} onChange={(e) => setRange(e.target.value as NonNullable<ResultFilters['range']>)}>
          <option value="all">Any date</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </Select>
      </div>
      {loading && <LoadingState rows={8} label="Loading results" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable
        caption="Student results"
        columns={columns}
        rows={data}
        rowKey={(r) => r.id}
        pageSize={10}
        empty={<EmptyState icon={AwardIcon} title="No results match" description="Change the filters, or approve evaluations to see results here." />} />

      }
    </>);

}