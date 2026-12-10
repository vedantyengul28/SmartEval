import { Link } from 'react-router-dom';
import {
  CircleXIcon,
  ClockIcon,
  FileTextIcon,
  InboxIcon,
  LayersIcon,
  ScanSearchIcon,
  TriangleAlertIcon,
  UserCheckIcon } from
'lucide-react';
import { buttonStyles } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { BulkMetrics, BulkOverviewJob } from '../../types/operations';
import { cn } from '../../utils/cn';
import { timeAgo } from '../../utils/format';

interface Metric {
  label: string;
  value: number;
  icon: typeof InboxIcon;
  tone?: string;
  href?: string;
}

function metricGroups(m: BulkMetrics): Metric[][] {
  return [
    [
      { label: 'Files uploaded', value: m.totalFiles, icon: InboxIcon },
      { label: 'Pages processed', value: m.totalPages, icon: FileTextIcon },
      { label: 'Students identified', value: m.studentsIdentified, icon: UserCheckIcon },
      { label: 'Sheets grouped', value: m.groupedSheets, icon: LayersIcon },
    ],
    [
      { label: 'Pending processing', value: m.pending, icon: ClockIcon, tone: 'text-info' },
      { label: 'Failed processing', value: m.failed, icon: CircleXIcon, tone: 'text-danger' },
      { label: 'Missing roll numbers', value: m.missingRolls, icon: TriangleAlertIcon, tone: 'text-warning' },
      { label: 'Unidentified sheets', value: m.unidentified, icon: ScanSearchIcon, tone: 'text-warning' },
    ],
  ];
}

export function StaffDashboardPage() {
  const { data, loading, error, reload } = useAsync(() => bulkProcessingApi.overview());

  const columns: Column<BulkOverviewJob>[] = [
  {
    key: 'file',
    header: 'Upload job',
    sortValue: (j) => j.fileName,
    render: (j) =>
    <div className="min-w-0">
          <p className="truncate font-medium text-ink">{j.fileName}</p>
          <p className="truncate text-xs text-ink-muted">{j.assessmentTitle || 'No examination linked'}</p>
        </div>

  },
  { key: 'pages', header: 'Pages', align: 'right', sortValue: (j) => j.totalPages, render: (j) => <span className="tabular">{j.processedPages} / {j.totalPages}</span> },
  { key: 'students', header: 'Students', align: 'right', sortValue: (j) => j.studentsIdentified, render: (j) => <span className="tabular">{j.studentsIdentified}</span> },
  {
    key: 'review',
    header: 'Needs review',
    align: 'right',
    sortValue: (j) => j.needsReview,
    render: (j) => <span className={j.needsReview ? 'tabular font-semibold text-warning' : 'tabular text-ink-muted'}>{j.needsReview}</span>
  },
  {
    key: 'failed',
    header: 'Failed',
    align: 'right',
    sortValue: (j) => j.failedPages,
    render: (j) => <span className={j.failedPages ? 'tabular font-semibold text-danger' : 'tabular text-ink-muted'}>{j.failedPages}</span>
  },
  { key: 'status', header: 'Status', render: (j) => <StatusBadge status={j.status} /> },
  { key: 'uploaded', header: 'Uploaded', sortValue: (j) => j.uploadedAt, render: (j) => <span className="text-xs text-ink-muted">{timeAgo(j.uploadedAt)}</span> },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (j) =>
    <Link to={`/staff/jobs/${j.id}`} className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
          Open
        </Link>

  }];


  return (
    <>
      <PageHeader
        title="Bulk processing"
        description="Monitor answer-sheet uploads: pages rasterised, roll numbers detected and sheets grouped per student."
        actions={
        <Link to="/staff/upload" className={buttonStyles({ variant: 'primary', size: 'md' })}>
            Upload answer sheets
          </Link>
        } />
      

      {loading && <LoadingState rows={6} label="Loading processing dashboard" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}

      {data && !loading &&
      <>
          <div className="space-y-4">
            {metricGroups(data.metrics).map((group, gi) =>
          <div key={gi} className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4 [&>*]:bg-surface">
                {group.map((metric) =>
            <div key={metric.label} className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                      <metric.icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {metric.label}
                    </div>
                    <p className={cn('tabular mt-1.5 text-2xl font-semibold tracking-tight', metric.value > 0 && metric.tone ? metric.tone : 'text-ink')}>
                      {metric.value}
                    </p>
                  </div>
            )}
              </div>
          )}
          </div>

          <Panel
          className="mt-6"
          title="Upload jobs"
          description="Every class PDF and per-student PDF you have processed, newest first."
          bodyClassName="p-0">
          
            <DataTable
            caption="Bulk processing jobs"
            columns={columns}
            rows={data.jobs}
            rowKey={(j) => j.id}
            pageSize={10}
            className="rounded-none border-0 shadow-none"
            empty={<EmptyState icon={InboxIcon} title="No uploads yet" description="Upload a class PDF to start processing answer sheets." />} />
          
          </Panel>
        </>
      }
    </>);

}
