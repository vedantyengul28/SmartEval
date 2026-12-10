import { useState } from 'react';
import { CircleXIcon, HourglassIcon, InboxIcon, LoaderCircleIcon, RotateCwIcon } from 'lucide-react';
import { toast } from 'sonner';
import { evaluationApi } from '../../services/evaluationApi';
import type { EvaluationDetail } from '../../types/evaluation';
import { Button } from '../ui/Button';
import { AISuggestionCard } from './AISuggestionCard';
import { TeacherReviewPanel } from './TeacherReviewPanel';
import type { EvaluationReviewState } from './useEvaluationReview';

interface EvaluationPanelProps {
  detail: EvaluationDetail;
  review: EvaluationReviewState;
  onReload?: () => void;
}

/** Right-hand column: AI suggestion (or its absence) followed by the teacher decision. */
export function EvaluationPanel({ detail, review, onReload }: EvaluationPanelProps) {
  const [retrying, setRetrying] = useState(false);
  const { evaluation, submission } = detail;

  const retry = async () => {
    setRetrying(true);
    try {
      await evaluationApi.reEvaluate(submission.id);
      toast.success('AI suggestion generated', { description: 'Review the suggested marks and feedback below.' });
      onReload?.();
    } catch (err) {
      toast.error('Could not run AI evaluation', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setRetrying(false);
    }
  };

  const missing = !evaluation &&
  <section className="rounded-xl border border-dashed border-line-strong bg-canvas p-6 text-center">
      {submission.status === 'Processing' &&
    <>
          <LoaderCircleIcon className="mx-auto h-6 w-6 animate-spin text-info" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-ink">AI evaluation in progress</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-muted">OCR and semantic scoring are still running. You'll get a notification when the suggestion is ready.</p>
        </>
    }
      {submission.status === 'Submitted' &&
    <>
          <InboxIcon className="mx-auto h-6 w-6 text-ink-muted" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-ink">Queued for AI evaluation</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-muted">This answer has not been scored yet.</p>
          <Button className="mt-4" size="sm" variant="ai" loading={retrying} onClick={() => void retry()} leftIcon={<HourglassIcon className="h-3.5 w-3.5" />}>
            Evaluate now
          </Button>
        </>
    }
      {submission.status === 'Failed' &&
    <>
          <CircleXIcon className="mx-auto h-6 w-6 text-danger" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-ink">AI evaluation failed</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-muted">
            OCR could not read this sheet reliably (confidence {Math.round((submission.ocrConfidence ?? 0) * 100)}%). Retry, or grade it manually below.
          </p>
          <Button className="mt-4" size="sm" loading={retrying} onClick={() => void retry()} leftIcon={<RotateCwIcon className="h-3.5 w-3.5" />}>
            Retry evaluation
          </Button>
        </>
    }
      {['AI Evaluated', 'Needs Review', 'Approved', 'Published'].includes(submission.status) &&
    <>
          <h2 className="text-sm font-semibold text-ink">No AI record for this answer</h2>
          <p className="mt-1 text-[13px] text-ink-muted">This result was graded manually.</p>
        </>
    }
    </section>;


  return (
    <div className="space-y-5">
      {evaluation ? <AISuggestionCard evaluation={evaluation} /> : missing}
      <TeacherReviewPanel review={review} evaluation={evaluation} />
    </div>);

}