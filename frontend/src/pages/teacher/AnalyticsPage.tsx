import { CircleCheckIcon, GaugeIcon, PercentIcon, ScaleIcon } from 'lucide-react';
import {
  AdjustmentChart,
  AverageScoreChart,
  CompletionChart,
  MissingConceptsList,
  QuestionPerformanceChart,
  StatusDonut } from
'../../components/analytics/AnalyticsCharts';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { StatCard } from '../../components/ui/StatCard';
import { useAsync } from '../../hooks/useAsync';
import { dashboardApi } from '../../services/dashboardApi';

export function AnalyticsPage() {
  const { data, loading, error, reload } = useAsync(() => dashboardApi.analytics());

  if (loading) {
    return (
      <>
        <PageHeader title="Analytics" description="How your classes are performing, and how closely your decisions track the AI." />
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) =>
          <LoadingState key={i} variant="panel" label="Loading analytics" />
          )}
        </div>
      </>);

  }
  if (error || !data) return <ErrorState message={error ?? 'No analytics available.'} onRetry={() => void reload()} />;

  const lowest = [...data.averageScores].sort((a, b) => a.average - b.average)[0];
  const weakestQuestion = [...data.questionPerformance].sort((a, b) => a.average - b.average)[0];
  const mostPending = [...data.completion].sort((a, b) => b.pending - a.pending)[0];

  return (
    <>
      <PageHeader title="Analytics" description="How your classes are performing, and how closely your decisions track the AI." />

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card lg:grid-cols-4 [&>*]:bg-surface">
        <StatCard label="Average score" value={data.summary.averageScore} decimals={1} suffix="%" icon={PercentIcon} />
        <StatCard label="AI–teacher agreement" value={data.summary.agreementRate} suffix="%" icon={CircleCheckIcon} trend="unchanged" />
        <StatCard label="Average adjustment" value={data.summary.averageAdjustment} decimals={2} icon={ScaleIcon} trend="marks per answer" />
        <StatCard label="Submission completion" value={data.summary.completionRate} suffix="%" icon={GaugeIcon} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Average score by assessment" description={lowest ? `${lowest.assessment} has the lowest class average at ${lowest.average}%.` : 'No graded submissions yet.'}>
          <AverageScoreChart data={data.averageScores} />
        </Panel>
        <Panel title="AI vs teacher adjustments" description={`${data.summary.agreementRate}% of AI suggestions were approved unchanged; changes lean slightly downward.`}>
          <AdjustmentChart data={data.adjustments} />
        </Panel>
        <Panel title="Question-wise performance" description={weakestQuestion ? `${weakestQuestion.label} (${weakestQuestion.question}) is the weakest question — consider revisiting it in class.` : 'No question-level scores yet.'}>
          <QuestionPerformanceChart data={data.questionPerformance} />
        </Panel>
        <Panel title="Common missing concepts" description="Concepts the AI most often marked as missing across submissions.">
          <MissingConceptsList data={data.missingConcepts} />
        </Panel>
        <Panel title="Evaluation status" description="Where every evaluated answer currently stands.">
          <StatusDonut data={data.statusDistribution} />
        </Panel>
        <Panel title="Submission completion" description={mostPending && mostPending.pending > 0 ? `${mostPending.assessment} still has ${mostPending.pending} students yet to submit.` : 'Every assigned student has submitted.'}>
          <CompletionChart data={data.completion} />
        </Panel>
      </div>
    </>);

}