import { Link } from 'react-router-dom';
import { LayersIcon } from 'lucide-react';
import { buttonStyles } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { bulkProcessingApi } from '../../services/bulkProcessingApi';
import type { BulkJobSummary } from '../../types/operations';
import { formatDate } from '../../utils/format';

export function StaffHistoryPage() {
  const { data, loading, error, reload } = useAsync(() => bulkProcessingApi.history());

  const columns: Column<BulkJobSummary>[] = [
  {
    key: 'file',
    header: 'File',
    sortValue: (h) => h.fileName,
    render: (h) =>
    <div className="min-w-0">
          <p className="truncate font-medium text-ink">{h.fileName}</p>
          <p className="truncate text-xs text-ink-muted">{h.assessmentTitle || 'Unlinked examination'}</p>
        </div>

  },
  { key: 'pages', header: 'Pages', align: 'right', sortValue: (h) => h.totalPages, render: (h) => <span className="tabular">{h.totalPages}</span> },
  { key: 'status', header: 'Status', render: (h) => <StatusBadge status={h.status} /> },
  { key: 'uploaded', header: 'Uploaded', sortValue: (h) => h.uploadedAt, render: (h) => <span className="text-ink-muted">{formatDate(h.uploadedAt)}</span> },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (h) =>
    <Link to={`/staff/jobs/${h.id}`} className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
          View pages
        </Link>

  }];


  return (
    <>
      <PageHeader title="Upload history" description="Every answer-sheet upload and its processing status." />
      {loading && <LoadingState rows={8} label="Loading upload history" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable
        caption="Bulk upload history"
        columns={columns}
        rows={data}
        rowKey={(h) => h.id}
        pageSize={12}
        empty={<EmptyState icon={LayersIcon} title="No uploads yet" description="Upload a class PDF from the Upload sheets page." />} />

      }
    </>);

}
