import React, { useState } from 'react';
import type { AssessmentDraft, QuestionDraft } from '../../../types/assessment';
import { RubricEditor, rubricTotal } from '../RubricEditor';
import { QuestionPicker } from './QuestionPicker';
import type { DraftErrors } from './useAssessmentDraft';

interface StepRubricProps {
  draft: AssessmentDraft;
  errors: DraftErrors;
  onUpdate: (id: string, patch: Partial<QuestionDraft>) => void;
}

export function StepRubric({ draft, errors, onUpdate }: StepRubricProps) {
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
        isComplete={(x) => x.rubric.every((r) => r.criteria.trim()) && rubricTotal(x.rubric) === x.maxMarks}
        hasError={(x) => !!errors[`${x.id}-rubric`]} />
      
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-muted">Q{index + 1}</p>
        <p className="mt-1 text-sm text-ink">{q.text}</p>
        <p className="mb-4 mt-3 text-[13px] text-ink-muted">
          Break the {q.maxMarks} marks into criteria. The AI scores each criterion separately and explains its reasoning, so you can see exactly where a student lost marks.
        </p>
        <RubricEditor rubric={q.rubric} onChange={(rubric) => onUpdate(q.id, { rubric })} maxMarks={q.maxMarks} idPrefix={q.id} showErrors={!!errors[`${q.id}-rubric`]} />
        {errors[`${q.id}-rubric`] &&
        <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {errors[`${q.id}-rubric`]}
          </p>
        }
      </div>
    </div>);

}