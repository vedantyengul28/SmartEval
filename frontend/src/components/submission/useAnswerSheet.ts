import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { submissionApi, type AnswerMap } from '../../services/submissionApi';
import type { Question } from '../../types/assessment';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const AUTOSAVE_MS = 1500;

/** Answer state, autosave and submission for the student answer sheet. */
export function useAnswerSheet(assessmentId: string, questions: Question[] | null) {
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [loaded, setLoaded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    let active = true;
    submissionApi.
    getDraft(assessmentId).
    then((draft) => active && setAnswers(draft)).
    finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [assessmentId]);

  const save = useCallback(
    async (manual = false) => {
      setSaveStatus('saving');
      try {
        const { savedAt: at } = await submissionApi.saveDraft(assessmentId, answers);
        setSavedAt(at);
        setSaveStatus('saved');
        setDirty(false);
        if (manual) toast.success('Draft saved');
      } catch {
        setSaveStatus('error');
        if (manual) toast.error('Could not save draft. Check your connection.');
      }
    },
    [assessmentId, answers]
  );

  useEffect(() => {
    if (!dirty) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), AUTOSAVE_MS);
    return () => window.clearTimeout(timer.current);
  }, [answers, dirty, save]);

  const update = (questionId: string, patch: AnswerMap[string]) => {
    setAnswers((prev) => ({ ...prev, [questionId]: { ...prev[questionId], ...patch } }));
    setDirty(true);
  };

  const isAnswered = (q: Question) => {
    const a = answers[q.id];
    if (!a) return false;
    if (q.type === 'text') return !!a.text?.trim();
    if (q.type === 'handwritten') return !!a.fileName;
    return !!a.code && a.code.trim() !== (q.starterCode ?? '').trim();
  };

  const answeredCount = questions?.filter(isAnswered).length ?? 0;

  const submit = async () => {
    setSubmitting(true);
    try {
      const { submittedAt: at } = await submissionApi.submit(assessmentId, answers);
      setSubmittedAt(at);
      toast.success('Answers submitted', { description: 'SmartEval will evaluate them and your teacher will review the results.' });
    } catch (err) {
      toast.error('Submission failed', { description: err instanceof Error ? err.message : 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return { answers, loaded, update, activeIndex, setActiveIndex, saveStatus, savedAt, save, isAnswered, answeredCount, submit, submitting, submittedAt };
}