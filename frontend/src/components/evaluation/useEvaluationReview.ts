import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { evaluationApi } from '../../services/evaluationApi';
import type { EvaluationDetail, EvaluationStatus, TeacherReview } from '../../types/evaluation';

/**
 * pending  — AI suggestion shown, teacher hasn't decided yet
 * accepted — teacher accepted the AI marks/feedback as-is
 * editing  — teacher is changing marks/feedback
 * approved — final; visible to the student once published
 */
export type ReviewMode = 'pending' | 'accepted' | 'editing' | 'approved';

export function useEvaluationReview(detail: EvaluationDetail | null) {
  const [mode, setMode] = useState<ReviewMode>('pending');
  const [marks, setMarks] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [comments, setComments] = useState('');
  const [review, setReview] = useState<TeacherReview | null>(null);
  const [status, setStatus] = useState<EvaluationStatus>('Submitted');
  const [approving, setApproving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!detail) return;
    const existing = detail.review;
    setReview(existing);
    setStatus(detail.submission.status);
    setMarks(existing?.finalMarks ?? detail.evaluation?.suggestedMarks ?? 0);
    setFeedback(existing?.feedback ?? detail.evaluation?.feedback ?? '');
    setComments(existing?.comments ?? '');
    setMode(existing ? 'approved' : 'pending');
  }, [detail]);

  const maxMarks = detail?.submission.maxMarks ?? 0;
  const suggested = detail?.evaluation?.suggestedMarks ?? null;
  const marksError = marks < 0 || marks > maxMarks ? `Enter a mark between 0 and ${maxMarks}.` : marks * 2 % 1 !== 0 ? 'Use steps of 0.5.' : null;
  const delta = suggested === null ? null : Math.round((marks - suggested) * 10) / 10;

  const acceptSuggestion = () => {
    if (!detail?.evaluation) return;
    setMarks(detail.evaluation.suggestedMarks);
    setFeedback(detail.evaluation.feedback);
    setMode('accepted');
    toast.success('AI suggestion accepted', { description: 'Review the feedback, then approve the result.' });
  };

  const startEditing = () => setMode('editing');

  const requestApproval = () => {
    if (marksError) {
      toast.error(marksError);
      return;
    }
    if (!feedback.trim()) {
      toast.error('Add feedback for the student before approving.');
      return;
    }
    setConfirmOpen(true);
  };

  const approve = async () => {
    if (!detail) return;
    setApproving(true);
    try {
      const saved = await evaluationApi.approve(detail.submission.id, {
        finalMarks: marks,
        feedback,
        comments,
        acceptedAI: mode === 'accepted' && delta === 0
      });
      setReview(saved);
      setStatus('Approved');
      setMode('approved');
      setConfirmOpen(false);
      toast.success('Result approved', { description: `${detail.submission.studentName} · ${marks} / ${maxMarks}` });
    } catch (err) {
      toast.error('Approval failed', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setApproving(false);
    }
  };

  return {
    mode,
    marks,
    setMarks,
    feedback,
    setFeedback,
    comments,
    setComments,
    review,
    status,
    approving,
    confirmOpen,
    setConfirmOpen,
    maxMarks,
    suggested,
    delta,
    marksError,
    acceptSuggestion,
    startEditing,
    requestApproval,
    approve
  };
}

export type EvaluationReviewState = ReturnType<typeof useEvaluationReview>;