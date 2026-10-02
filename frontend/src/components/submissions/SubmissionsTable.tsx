import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InboxIcon } from 'lucide-react';
import type { Submission } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { formatMarks, timeAgo } from '../../utils/format';
import { QuestionTypeBadge } from '../assessments/QuestionTypeBadge';
import { Avatar } from '../ui/Avatar';
import { buttonStyles } from '../ui/Button';
import { DataTable, type Column } from '../ui/DataTable';
import { EmptyState } from '../ui/EmptyState';
import { StatusBadge } from '../ui/StatusBadge';

interface SubmissionsTableProps {
  rows: Submission[];
  variant?: 'all' | 'ai';
  emptyAction?: React.ReactNode;
}

const studentColumn: Column<Submission> = {
  key: 'student',
  header: 'Student',
  sortValue: (s) => s.studentName,
  render: (s) =>
  <div className="flex items-center gap-2.5">
      <Avatar name={s.studentName} size="xs" />
      <div>
        <p className="whitespace-nowrap font-medium text-ink">{s.studentName}</p>
        <p className="text-xs text-ink-muted">{s.rollNo}</p>
      </div>
    </div>

};

const questionColumn: Column<Submission> = {
  key: 'question',
  header: 'Assessment / question',
  render: (s) =>
  <div className="max-w-xs">
      <p className="truncate text-ink">{s.assessmentTitle}</p>
      <p className="truncate text-xs text-ink-muted">
        Q{s.questionNumber} · {s.questionText}
      </p>
    </div>

};

const aiColumn: Column<Submission> = {
  key: 'ai',
  header: 'AI score',
  align: 'right',
  sortValue: (s) => (s.aiScore ?? -1) / s.maxMarks,
  render: (s) => s.aiScore !== undefined ? <span className="tabular font-medium text-ai">{formatMarks(s.aiScore)}/{s.maxMarks}</span> : <span className="text-ink-muted">—</span>
};

const statusColumn: Column<Submission> = { key: 'status', header: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge status={s.status} /> };

export function SubmissionsTable({ rows, variant = 'all', emptyAction }: SubmissionsTableProps) {
  const navigate = useNavigate();

  const columns: Column<Submission>[] =
  variant === 'ai' ?
  [
  studentColumn,
  questionColumn,
  aiColumn,
  {
    key: 'confidence',
    header: 'Confidence',
    sortValue: (s) => s.confidence ?? 0,
    render: (s) => {
      const pct = Math.round((s.confidence ?? 0) * 100);
      const low = pct < 75;
      return (
        <div className="flex w-28 items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div className={cn('h-full rounded-full', low ? 'bg-warning' : 'bg-ai')} style={{ width: `${pct}%` }} />
                  </div>
                  <span className={cn('tabular w-8 text-right text-xs', low ? 'font-medium text-warning' : 'text-ink-muted')}>{pct}%</span>
                </div>);

    }
  },
  statusColumn,
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (s) =>
    <Link to={`/teacher/evaluations/${s.id}`} onClick={(e) => e.stopPropagation()} className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                Review
              </Link>

  }] :

  [
  studentColumn,
  questionColumn,
  { key: 'type', header: 'Type', render: (s) => <QuestionTypeBadge type={s.questionType} /> },
  { key: 'submitted', header: 'Submitted', sortValue: (s) => s.submittedAt, render: (s) => <span className="whitespace-nowrap text-xs">{timeAgo(s.submittedAt)}</span> },
  aiColumn,
  {
    key: 'final',
    header: 'Final',
    align: 'right',
    render: (s) => s.finalScore !== undefined ? <span className="tabular font-semibold text-ink">{formatMarks(s.finalScore)}/{s.maxMarks}</span> : <span className="text-ink-muted">—</span>
  },
  statusColumn];


  return (
    <DataTable
      caption="Submissions"
      columns={columns}
      rows={rows}
      rowKey={(s) => s.id}
      onRowClick={(s) => navigate(`/teacher/evaluations/${s.id}`)}
      pageSize={10}
      empty={<EmptyState icon={InboxIcon} title="No submissions match" description="Adjust the filters to see more answers." action={emptyAction} />} />);


}