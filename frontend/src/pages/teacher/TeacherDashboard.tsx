import React from 'react';
import { Link } from 'react-router-dom';
import { CircleCheckIcon, ClipboardListIcon, EyeIcon, LayersIcon, PlusIcon, ScanSearchIcon } from 'lucide-react';
import { ActivityTimeline } from '../../components/dashboard/ActivityTimeline';
import { EvaluationActivityChart } from '../../components/dashboard/EvaluationActivityChart';
import { EvaluationQueue } from '../../components/dashboard/EvaluationQueue';
import { RecentAssessmentsTable } from '../../components/dashboard/RecentAssessmentsTable';
import { buttonStyles } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { dashboardApi } from '../../services/dashboardApi';
import { greetingFor } from '../../utils/format';

export function TeacherDashboard() {
  const { user } = useAuth();
  const { data: stats, loading, error, reload } = useAsync(() => dashboardApi.teacherStats());
  const lastName = user?.name.split(' ').slice(-1)[0] ?? '';

  return (
    <>
      <PageHeader
        title={`${greetingFor()}, Professor ${lastName}`}
        description="Here's what needs your attention today."
        actions={
        <>
            <Link to="/teacher/bulk-processing" className={buttonStyles({ variant: 'secondary' })}>
              <LayersIcon className="h-4 w-4" aria-hidden="true" />
              Bulk upload
            </Link>
            <Link to="/teacher/assessments/create" className={buttonStyles({ variant: 'primary' })}>
              <PlusIcon className="h-4 w-4" aria-hidden="true" />
              Create assessment
            </Link>
          </>
        } />
      

      {error ?
      <ErrorState message={error} onRetry={() => void reload()} className="mb-6" /> :

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card lg:grid-cols-4 [&>*]:bg-surface">
          {loading || !stats ?
        Array.from({ length: 4 }).map((_, i) =>
        <div key={i} className="px-5 py-4">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="mt-3 h-6 w-20" />
              </div>
        ) :

        <>
              <StatCard label="Active assessments" value={stats.activeAssessments} trend={stats.activeTrend} icon={ClipboardListIcon} href="/teacher/assessments" />
              <StatCard label="Pending evaluations" value={stats.pendingEvaluations} trend={stats.pendingTrend} trendTone="attention" icon={EyeIcon} href="/teacher/evaluations" />
              <StatCard label="AI evaluated" value={stats.aiEvaluated} trend={stats.aiTrend} icon={ScanSearchIcon} href="/teacher/submissions" />
              <StatCard label="Approved results" value={stats.approvedResults} trend={stats.approvedTrend} trendTone="positive" icon={CircleCheckIcon} href="/teacher/results" />
            </>
        }
        </div>
      }

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <EvaluationQueue />
        </div>
        <ActivityTimeline />
      </div>

      <div className="mt-6">
        <EvaluationActivityChart />
      </div>

      <div className="mt-8">
        <RecentAssessmentsTable />
      </div>
    </>);

}