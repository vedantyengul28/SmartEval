import React from 'react';
import type { AssessmentDraft } from '../../../types/assessment';
import { Field, Input, Textarea } from '../../ui/Input';
import type { DraftErrors } from './useAssessmentDraft';

interface StepBasicInfoProps {
  draft: AssessmentDraft;
  errors: DraftErrors;
  subjects: string[];
  onChange: (patch: Partial<AssessmentDraft>) => void;
}

export function StepBasicInfo({ draft, errors, subjects, onChange }: StepBasicInfoProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Field label="Assessment name" htmlFor="title" required error={errors.title} className="md:col-span-2">
        <Input id="title" value={draft.title} onChange={(e) => onChange({ title: e.target.value })} invalid={!!errors.title} placeholder="e.g. DBMS Internal Assessment" />
      </Field>
      <Field label="Subject" htmlFor="subject" required error={errors.subject} hint="Pick an existing subject or type a new one.">
        <Input id="subject" list="subject-options" value={draft.subject} onChange={(e) => onChange({ subject: e.target.value })} invalid={!!errors.subject} placeholder="Database Management Systems" />
        <datalist id="subject-options">
          {subjects.map((s) =>
          <option key={s} value={s} />
          )}
        </datalist>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Duration (minutes)" htmlFor="duration" required error={errors.durationMinutes}>
          <Input id="duration" type="number" min={1} value={draft.durationMinutes || ''} onChange={(e) => onChange({ durationMinutes: Number(e.target.value) })} invalid={!!errors.durationMinutes} />
        </Field>
        <Field label="Total marks" htmlFor="totalMarks" required error={errors.totalMarks}>
          <Input id="totalMarks" type="number" min={1} value={draft.totalMarks || ''} onChange={(e) => onChange({ totalMarks: Number(e.target.value) })} invalid={!!errors.totalMarks} />
        </Field>
      </div>
      <Field label="Description" htmlFor="description" hint="Shown to students on their assessment card." className="md:col-span-2">
        <Textarea id="description" value={draft.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Units covered, instructions, allowed resources…" rows={3} />
      </Field>
    </div>);

}