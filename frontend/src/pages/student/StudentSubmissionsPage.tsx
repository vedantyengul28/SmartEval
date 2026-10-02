import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SendIcon } from 'lucide-react';
import { buttonStyles } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { studentApi } from '../../services/studentApi';
import type { StudentAssessment } from '../../types/assessment';
import { formatDateTime, formatMarks } from '../../utils/format';

const stageText: Record<string, string> = {
  Submitted: 'Queued for AI evaluation',
  Evaluating: 'Teacher is reviewing',
  'Result Published': 'Teacher approved'
};

export function StudentSubmissionsPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => studentApi.myAssessments());
  const rows = useMemo(() => (data ?? []).filter((a) => a.submittedAt).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')), [data]);

  const columns: Column<StudentAssessment>[] = [
  {
    key: 'title',
    header: 'Assessment',
    sortValue: (a) => a.title,
    render: (a) =>
    <div>
          <p className="font-medium text-ink">{a.title}</p>
          <p className="text-xs text-ink-muted">{a.subject}</p>
        </div>

  },
  { key: 'submitted', header: 'Submitted', sortValue: (a) => a.submittedAt ?? '', render: (a) => <span className="whitespace-nowrap text-xs">{a.submittedAt && formatDateTime(a.submittedAt)}</span> },
  { key: 'answered', header: 'Answered', align: 'right', render: (a) => <span className="tabular">{a.answered} / {a.totalQuestions}</span> },
  {
    key: 'status',
    header: 'Evaluation',
    render: (a) =>
    <div className="flex flex-col items-start gap-1">
          <StatusBadge status={a.status} />
          <span className="text-[11px] text-ink-muted">{stageText[a.status]}</span>
        </div>

  },
  {
    key: 'result',
    header: 'Result',
    align: 'right',
    render: (a) =>
    a.status === 'Result Published' && a.score !== undefined ?
    <Link to={`/student/results/${a.assessmentId}`} onClick={(e) => e.stopPropagation()} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            <span className="tabular">{formatMarks(a.score)} / {a.maxMarks}</span>
          </Link> :

    <span className="text-xs text-ink-muted">Awaiting teacher approval</span>

  }];


  return (
    <>
      <PageHeader title="Submissions" description="Assessments you've submitted. Marks appear only after your teacher approves them." />
      {loading && <LoadingState rows={5} />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data &&
      <DataTable
        caption="My submissions"
        columns={columns}
        rows={rows}
        rowKey={(a) => a.assessmentId}
        onRowClick={(a) => navigate(a.status === 'Result Published' ? `/student/results/${a.assessmentId}` : `/student/assessment/${a.assessmentId}`)}
        empty={
        <EmptyState
          icon={SendIcon}
          title="No submissions yet"
          description="When you submit an assessment it will appear here with its evaluation progress."
          action={
          <Link to="/student/assessments" className={buttonStyles({ variant: 'primary' })}>
                  Go to my assessments
                </Link>
          } />

        } />

      }
    </>);

}