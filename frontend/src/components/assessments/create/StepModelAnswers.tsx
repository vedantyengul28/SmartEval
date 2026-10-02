import React, { useState } from 'react';
import type { AssessmentDraft, QuestionDraft } from '../../../types/assessment';
import { Field, Textarea } from '../../ui/Input';
import { TagInput } from '../../ui/TagInput';
import { QuestionTypeBadge } from '../QuestionTypeBadge';
import { QuestionPicker } from './QuestionPicker';
import type { DraftErrors } from './useAssessmentDraft';

interface StepModelAnswersProps {
  draft: AssessmentDraft;
  errors: DraftErrors;
  onUpdate: (id: string, patch: Partial<QuestionDraft>) => void;
}

export function StepModelAnswers({ draft, errors, onUpdate }: StepModelAnswersProps) {
  const [selectedId, setSelectedId] = useState(draft.questions[0]?.id ?? '');
  const q = draft.questions.find((x) => x.id === selectedId) ?? draft.questions[0];
  if (!q) return null;
  const index = draft.questions.indexOf(q);

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <QuestionPicker
        questions={draft.questions}
        selectedId={q.id}
        onSelect={setSelectedId}
        isComplete={(x) => x.modelAnswer.trim().length >= 20 && x.expectedConcepts.length > 0}
        hasError={(x) => !!errors[`${x.id}-model`] || !!errors[`${x.id}-concepts`]} />
      
      <div className="min-w-0 space-y-5">
        <div className="rounded-lg bg-canvas px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="font-semibold">Q{index + 1}</span>
            <QuestionTypeBadge type={q.type} />
            <span>{q.maxMarks} marks</span>
          </div>
          <p className="mt-1.5 text-sm text-ink">{q.text}</p>
        </div>
        <Field
          label="Model answer"
          htmlFor={`${q.id}-model`}
          required
          error={errors[`${q.id}-model`]}
          hint="The AI measures semantic similarity against this answer — write it the way a full-marks student would.">
          
          <Textarea id={`${q.id}-model`} rows={7} value={q.modelAnswer} onChange={(e) => onUpdate(q.id, { modelAnswer: e.target.value })} invalid={!!errors[`${q.id}-model`]} />
        </Field>
        <Field label="Expected concepts" htmlFor={`${q.id}-concepts`} required error={errors[`${q.id}-concepts`]} hint="Concepts the AI checks for. Shown to the teacher as matched or missing.">
          <TagInput id={`${q.id}-concepts`} value={q.expectedConcepts} onChange={(expectedConcepts) => onUpdate(q.id, { expectedConcepts })} tone="accent" placeholder="e.g. Transitive dependency" />
        </Field>
        <Field label="Important keywords" htmlFor={`${q.id}-keywords`} hint="Optional terms that strengthen a match.">
          <TagInput id={`${q.id}-keywords`} value={q.keywords} onChange={(keywords) => onUpdate(q.id, { keywords })} placeholder="e.g. functional dependency" />
        </Field>
      </div>
    </div>);

}