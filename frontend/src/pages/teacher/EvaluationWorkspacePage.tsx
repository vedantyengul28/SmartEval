import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EvaluationHeader } from '../../components/evaluation/EvaluationHeader';
import { EvaluationPanel } from '../../components/evaluation/EvaluationPanel';
import { StudentAnswerViewer } from '../../components/evaluation/StudentAnswerViewer';
import { useEvaluationReview } from '../../components/evaluation/useEvaluationReview';
import { buttonStyles } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { evaluationApi } from '../../services/evaluationApi';
import { cn } from '../../utils/cn';
import { formatMarks } from '../../utils/format';

export function EvaluationWorkspacePage() {
  const { id = '' } = useParams();
  const { data: detail, loading, error, reload } = useAsync(() => evaluationApi.getDetail(id), [id]);
  const review = useEvaluationReview(detail);
  const [mobilePane, setMobilePane] = useState<'answer' | 'evaluation'>('answer');

  if (loading) return <LoadingState variant="workspace" label="Loading evaluation workspace" />;
  if (error || !detail) {
    return (
      <ErrorState
        title="Submission unavailable"
        message={error ?? 'Not found'}
        onRetry={() => void reload()} />);


  }

  const approvedAndNext = review.mode === 'approved' && detail.queue.nextId;

  return (
    <>
      <EvaluationHeader detail={detail} status={review.status} />

      {/* Below lg, switch panes instead of squeezing two columns */}
      <SegmentedControl
        label="Workspace pane"
        value={mobilePane}
        onChange={setMobilePane}
        className="mb-4 lg:hidden"
        options={[
        { value: 'answer', label: 'Student answer' },
        { value: 'evaluation', label: 'Evaluation' }]
        } />
      

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-[1.1fr_1fr]">
        <div className={cn('lg:sticky lg:top-24 lg:self-start', mobilePane !== 'answer' && 'hidden lg:block')}>
          <StudentAnswerViewer submission={detail.submission} question={detail.question} evaluation={detail.evaluation} />
        </div>
        <div className={cn(mobilePane !== 'evaluation' && 'hidden lg:block')}>
          <EvaluationPanel detail={detail} review={review} onReload={() => void reload()} />
          {approvedAndNext &&
          <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-surface px-5 py-3 text-sm shadow-card">
              <span className="text-ink-soft">{detail.queue.total - 1} more in your queue</span>
              <Link to={`/teacher/evaluations/${detail.queue.nextId}`} className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                Next submission
              </Link>
            </div>
          }
        </div>
      </div>

      <ConfirmDialog
        open={review.confirmOpen}
        onClose={() => review.setConfirmOpen(false)}
        onConfirm={() => void review.approve()}
        loading={review.approving}
        tone="accent"
        title="Approve this result?"
        description={`${detail.submission.studentName} will receive ${formatMarks(review.marks)} / ${review.maxMarks} with your feedback once results are published.`}
        confirmLabel="Approve result">
        
        {review.suggested !== null && review.delta !== 0 &&
        <p className="rounded-lg bg-canvas px-3 py-2 text-[13px] text-ink-soft">
            You changed the AI suggestion of {formatMarks(review.suggested)} by {review.delta! > 0 ? '+' : ''}
            {formatMarks(review.delta ?? 0)}. This adjustment is recorded in the audit trail.
          </p>
        }
      </ConfirmDialog>
      <span className="sr-only" aria-live="polite">
        {review.mode === 'approved' ? 'Result approved' : ''}
      </span>
    </>);

}