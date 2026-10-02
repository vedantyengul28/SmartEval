import React from 'react';
import { PencilIcon } from 'lucide-react';
import type { AssessmentDraft } from '../../../types/assessment';
import { formatMarks } from '../../../utils/format';
import { QuestionTypeBadge } from '../QuestionTypeBadge';

interface StepReviewProps {
  draft: AssessmentDraft;
  onEdit: (step: number) => void;
}

function EditButton({ onClick, label }: {onClick: () => void;label: string;}) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline" aria-label={label}>
      <PencilIcon className="h-3 w-3" aria-hidden="true" />
      Edit
    </button>);

}

export function StepReview({ draft, onEdit }: StepReviewProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-ink">{draft.title}</h3>
            <p className="mt-1 text-sm text-ink-muted">{draft.subject}</p>
          </div>
          <EditButton onClick={() => onEdit(0)} label="Edit basic information" />
        </div>
        {draft.description && <p className="mt-3 text-sm text-ink-soft">{draft.description}</p>}
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-4 text-sm">
          {[
          ['Duration', `${draft.durationMinutes} min`],
          ['Total marks', draft.totalMarks],
          ['Questions', draft.questions.length]].
          map(([k, v]) =>
          <div key={k}>
              <dt className="text-xs text-ink-muted">{k}</dt>
              <dd className="tabular font-semibold text-ink">{v}</dd>
            </div>
          )}
        </dl>
      </section>

      {draft.questions.map((q, i) =>
      <section key={q.id} className="rounded-xl border border-line p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="font-semibold text-ink">Question {i + 1}</span>
                <QuestionTypeBadge type={q.type} />
                <span>{q.maxMarks} marks</span>
              </div>
              <p className="mt-2 text-sm font-medium text-ink">{q.text}</p>
            </div>
            <EditButton onClick={() => onEdit(1)} label={`Edit question ${i + 1}`} />
          </div>

          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-medium text-ink-muted">Model answer</h4>
                <EditButton onClick={() => onEdit(2)} label={`Edit model answer ${i + 1}`} />
              </div>
              <p className="mt-1.5 line-clamp-5 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">{q.modelAnswer}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {q.expectedConcepts.map((c) =>
              <span key={c} className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                    {c}
                  </span>
              )}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-medium text-ink-muted">Rubric</h4>
                <EditButton onClick={() => onEdit(3)} label={`Edit rubric ${i + 1}`} />
              </div>
              <table className="mt-1.5 w-full text-[13px]">
                <tbody>
                  {q.rubric.map((r) =>
                <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="py-1.5 text-ink-soft">{r.criteria}</td>
                      <td className="tabular py-1.5 text-right font-medium text-ink">{formatMarks(r.marks)}</td>
                    </tr>
                )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>);

}