import React, { useMemo, useState } from 'react';
import { ClipboardListIcon } from 'lucide-react';
import { StudentAssessmentCard } from '../../components/student/StudentAssessmentCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { studentApi } from '../../services/studentApi';
import type { StudentAssessment } from '../../types/assessment';

type Tab = 'all' | 'open' | 'submitted' | 'results';

const match: Record<Tab, (a: StudentAssessment) => boolean> = {
  all: () => true,
  open: (a) => a.status === 'Upcoming' || a.status === 'In Progress',
  submitted: (a) => a.status === 'Submitted' || a.status === 'Evaluating',
  results: (a) => a.status === 'Result Published'
};

export function MyAssessmentsPage() {
  const { data, loading, error, reload } = useAsync(() => studentApi.myAssessments());
  const [tab, setTab] = useState<Tab>('all');
  const rows = useMemo(() => (data ?? []).filter(match[tab]), [data, tab]);
  const count = (t: Tab) => (data ?? []).filter(match[t]).length;

  return (
    <>
      <PageHeader title="My assessments" description="Answer open assessments and follow the evaluation of the ones you've submitted." />
      <SegmentedControl
        label="Filter assessments"
        value={tab}
        onChange={setTab}
        className="mb-5"
        options={[
        { value: 'all', label: 'All', count: count('all') },
        { value: 'open', label: 'Open', count: count('open') },
        { value: 'submitted', label: 'Submitted', count: count('submitted') },
        { value: 'results', label: 'Results', count: count('results') }]
        } />
      
      {loading && <LoadingState variant="cards" rows={6} />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading && (
      rows.length ?
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((a) =>
        <StudentAssessmentCard key={a.assessmentId} assessment={a} />
        )}
          </div> :

      <div className="rounded-xl border border-line bg-surface">
            <EmptyState icon={ClipboardListIcon} title="Nothing here" description="Assessments in this category will appear here." />
          </div>)
      }
    </>);

}