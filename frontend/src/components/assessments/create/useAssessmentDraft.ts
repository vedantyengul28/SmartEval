import { useState } from 'react';
import { toast } from 'sonner';
import { assessmentApi } from '../../../services/assessmentApi';
import type { Assessment, AssessmentDraft, QuestionDraft } from '../../../types/assessment';
import { rubricTotal } from '../RubricEditor';

export const WIZARD_STEPS = [
{ id: 'basics', label: 'Basic information' },
{ id: 'questions', label: 'Questions' },
{ id: 'model', label: 'Model answers' },
{ id: 'rubric', label: 'Rubric' },
{ id: 'review', label: 'Review' }] as
const;

export type DraftErrors = Record<string, string>;

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const emptyQuestion = (): QuestionDraft => ({
  id: uid('q'),
  text: '',
  type: 'text',
  maxMarks: 5,
  modelAnswer: '',
  expectedConcepts: [],
  keywords: [],
  rubric: [{ id: uid('r'), criteria: '', marks: 5 }]
});

const sampleDraft = (): AssessmentDraft => ({
  title: 'Operating Systems Unit Test 2',
  subject: 'Operating Systems',
  description: 'Memory management and page replacement.',
  durationMinutes: 45,
  totalMarks: 15,
  questions: [
  {
    id: uid('q'),
    text: 'Explain paging with a neat diagram. How does it eliminate external fragmentation?',
    type: 'handwritten',
    maxMarks: 8,
    modelAnswer: 'Paging divides logical memory into fixed-size pages and physical memory into frames of the same size. A page table maps pages to frames, so a process need not occupy contiguous memory, eliminating external fragmentation (internal fragmentation may remain in the last page).',
    expectedConcepts: ['Pages and frames', 'Page table', 'Non-contiguous allocation', 'Internal fragmentation'],
    keywords: ['page table', 'frame', 'fragmentation'],
    rubric: [
    { id: uid('r'), criteria: 'Layer explanation', marks: 4 },
    { id: uid('r'), criteria: 'Correct sequence', marks: 2 },
    { id: uid('r'), criteria: 'Examples', marks: 2 }]

  },
  {
    id: uid('q'),
    text: 'Compare FIFO and LRU page replacement for the reference string 7 0 1 2 0 3 0 4 with 3 frames.',
    type: 'text',
    maxMarks: 7,
    modelAnswer: 'FIFO replaces the oldest loaded page; LRU replaces the least recently used page. For the given string with 3 frames, FIFO causes 7 page faults while LRU causes 6, showing LRU better approximates optimal replacement.',
    expectedConcepts: ['FIFO policy', 'LRU policy', 'Page fault count', 'Belady anomaly'],
    keywords: ['page fault', 'reference string', 'frames'],
    rubric: [
    { id: uid('r'), criteria: 'Policy definitions', marks: 2 },
    { id: uid('r'), criteria: 'Correct fault computation', marks: 4 },
    { id: uid('r'), criteria: 'Conclusion', marks: 1 }]

  }]

});

function validate(step: number, draft: AssessmentDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (step === 0) {
    if (draft.title.trim().length < 3) errors.title = 'Give the assessment a name (at least 3 characters).';
    if (!draft.subject.trim()) errors.subject = 'Subject is required.';
    if (!(draft.durationMinutes > 0)) errors.durationMinutes = 'Duration must be more than 0.';
    if (!(draft.totalMarks > 0)) errors.totalMarks = 'Total marks must be more than 0.';
  }
  if (step === 1) {
    draft.questions.forEach((q) => {
      if (q.text.trim().length < 10) errors[`${q.id}-text`] = 'Write the full question (at least 10 characters).';
      if (!(q.maxMarks > 0)) errors[`${q.id}-marks`] = 'Marks must be more than 0.';
    });
    const sum = draft.questions.reduce((s, q) => s + q.maxMarks, 0);
    if (sum !== draft.totalMarks) errors.questionsTotal = `Question marks add up to ${sum}, but the assessment total is ${draft.totalMarks}.`;
  }
  if (step === 2) {
    draft.questions.forEach((q) => {
      if (q.modelAnswer.trim().length < 20) errors[`${q.id}-model`] = 'Add a model answer (at least 20 characters).';
      if (q.expectedConcepts.length === 0) errors[`${q.id}-concepts`] = 'Add at least one expected concept.';
    });
  }
  if (step === 3) {
    draft.questions.forEach((q) => {
      if (q.rubric.some((r) => !r.criteria.trim())) errors[`${q.id}-rubric`] = 'Every criterion needs a name.';else
      if (rubricTotal(q.rubric) !== q.maxMarks) errors[`${q.id}-rubric`] = `Rubric must total ${q.maxMarks} marks.`;
    });
  }
  return errors;
}

export function useAssessmentDraft() {
  const [draft, setDraft] = useState<AssessmentDraft>({
    title: '',
    subject: '',
    description: '',
    durationMinutes: 60,
    totalMarks: 10,
    questions: [emptyQuestion()]
  });
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Assessment | null>(null);

  const updateBasics = (patch: Partial<AssessmentDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const updateQuestion = (id: string, patch: Partial<QuestionDraft>) =>
  setDraft((d) => ({ ...d, questions: d.questions.map((q) => q.id === id ? { ...q, ...patch } : q) }));

  const addQuestion = () => setDraft((d) => ({ ...d, questions: [...d.questions, emptyQuestion()] }));

  const removeQuestion = (id: string) => setDraft((d) => ({ ...d, questions: d.questions.filter((q) => q.id !== id) }));

  const moveQuestion = (id: string, delta: -1 | 1) =>
  setDraft((d) => {
    const index = d.questions.findIndex((q) => q.id === id);
    const target = index + delta;
    if (target < 0 || target >= d.questions.length) return d;
    const questions = [...d.questions];
    [questions[index], questions[target]] = [questions[target], questions[index]];
    return { ...d, questions };
  });

  const next = () => {
    const found = validate(step, draft);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Some details need attention', { description: Object.values(found)[0] });
      return;
    }
    setDirection(1);
    setStep((s) => Math.min(s + 1, WIZARD_STEPS.length - 1));
  };

  const back = () => {
    setErrors({});
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  const goTo = (index: number) => {
    if (index >= step) return;
    setErrors({});
    setDirection(-1);
    setStep(index);
  };

  const loadSample = () => {
    setDraft(sampleDraft());
    setErrors({});
    toast.success('Sample assessment loaded', { description: 'Edit anything before creating it.' });
  };

  const submit = async () => {
    for (let i = 0; i < 4; i++) {
      const found = validate(i, draft);
      if (Object.keys(found).length) {
        setErrors(found);
        setDirection(-1);
        setStep(i);
        toast.error('Please complete this step first');
        return;
      }
    }
    setSubmitting(true);
    try {
      const result = await assessmentApi.create(draft);
      setCreated(result);
      toast.success('Assessment created', { description: `${result.title} is now active for students.` });
    } catch (err) {
      toast.error('Could not create assessment', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setDraft({ title: '', subject: '', description: '', durationMinutes: 60, totalMarks: 10, questions: [emptyQuestion()] });
    setStep(0);
    setErrors({});
    setCreated(null);
  };

  return { draft, step, direction, errors, submitting, created, updateBasics, updateQuestion, addQuestion, removeQuestion, moveQuestion, next, back, goTo, loadSample, submit, reset };
}