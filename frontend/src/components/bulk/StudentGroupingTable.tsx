import React from 'react';
import { Link } from 'react-router-dom';
import { UsersIcon } from 'lucide-react';
import type { BulkStudentGroup } from '../../types/operations';
import { cn } from '../../utils/cn';
import { buttonStyles } from '../ui/Button';
import { DataTable, type Column } from '../ui/DataTable';
import { EmptyState } from '../ui/EmptyState';
import { StatusBadge } from '../ui/StatusBadge';

export function StudentGroupingTable({ groups }: {groups: BulkStudentGroup[];}) {
  const columns: Column<BulkStudentGroup>[] = [
  { key: 'roll', header: 'Roll No', sortValue: (g) => g.rollNo, render: (g) => <span className="tabular font-mono text-[13px] text-ink">{g.rollNo}</span> },
  { key: 'student', header: 'Student', sortValue: (g) => g.studentName, render: (g) => <span className="font-medium text-ink">{g.studentName}</span> },
  { key: 'pages', header: 'Pages', render: (g) => <span className="tabular">{g.pages}</span> },
  {
    key: 'ocr',
    header: 'OCR',
    sortValue: (g) => g.ocrConfidence,
    render: (g) =>
    <span className={cn('tabular font-medium', g.ocrConfidence < 70 ? 'text-danger' : g.ocrConfidence < 85 ? 'text-warning' : 'text-ink')}>{g.ocrConfidence}%</span>

  },
  { key: 'evaluation', header: 'Evaluation', render: (g) => <span className="tabular">{g.evaluation}</span> },
  { key: 'status', header: 'Status', sortValue: (g) => g.status, render: (g) => <StatusBadge status={g.status} /> },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (g) =>
    g.status === 'Manual Review' || g.status === 'Failed' ?
    <Link to="/teacher/manual-review" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            Resolve
          </Link> :
    null
  }];


  return (
    <DataTable
      caption="Student sheet grouping"
      columns={columns}
      rows={groups}
      rowKey={(g) => g.rollNo}
      pageSize={8}
      empty={<EmptyState icon={UsersIcon} title="Grouping hasn't started" description="Students appear here once roll numbers are detected and pages are grouped." />} />);


}