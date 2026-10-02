import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { AssessmentDraft, QuestionDraft, QuestionType } from '../../../types/assessment';
import { cn } from '../../../utils/cn';
import { questionTypeLabel } from '../../../utils/format';
import { Button } from '../../ui/Button';
import { Field, Input, Textarea } from '../../ui/Input';
import { Tooltip } from '../../ui/Tooltip';
import { questionTypeIcons } from '../QuestionTypeBadge';
import type { DraftErrors } from './useAssessmentDraft';

interface StepQuestionsProps {
  draft: AssessmentDraft;
  errors: DraftErrors;
  onUpdate: (id: string, patch: Partial<QuestionDraft>) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
}

const types: QuestionType[] = ['text', 'handwritten', 'programming'];

export function StepQuestions({ draft, errors, onUpdate, onAdd, onRemove, onMove }: StepQuestionsProps) {
  const sum = draft.questions.reduce((s, q) => s + (q.maxMarks || 0), 0);
  const balanced = sum === draft.totalMarks;

  return (
    <div>
      <ol className="space-y-4">
        <AnimatePresence initial={false}>
          {draft.questions.map((q, i) =>
          <motion.li
            key={q.id}
            layout="position"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-xl border border-line bg-canvas/50 p-4 sm:p-5">
            
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Question {i + 1}</h3>
                <div className="flex items-center gap-0.5">
                  <Tooltip label="Move up">
                    <Button size="icon-sm" variant="ghost" onClick={() => onMove(q.id, -1)} disabled={i === 0} aria-label={`Move question ${i + 1} up`}>
                      <ArrowUpIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Tooltip>
                  <Tooltip label="Move down">
                    <Button size="icon-sm" variant="ghost" onClick={() => onMove(q.id, 1)} disabled={i === draft.questions.length - 1} aria-label={`Move question ${i + 1} down`}>
                      <ArrowDownIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Tooltip>
                  <Tooltip label="Remove question">
                    <Button size="icon-sm" variant="ghost" onClick={() => onRemove(q.id)} disabled={draft.questions.length === 1} aria-label={`Remove question ${i + 1}`}>
                      <Trash2Icon className="h-3.5 w-3.5" />
                    </Button>
                  </Tooltip>
                </div>
              </div>

              <Field label="Question text" htmlFor={`${q.id}-text`} required error={errors[`${q.id}-text`]}>
                <Textarea id={`${q.id}-text`} rows={2} value={q.text} onChange={(e) => onUpdate(q.id, { text: e.target.value })} invalid={!!errors[`${q.id}-text`]} placeholder="e.g. Explain normalization with examples of 1NF, 2NF and 3NF." />
              </Field>

              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_140px]">
                <fieldset>
                  <legend className="mb-1.5 text-[13px] font-medium text-ink">Answer type</legend>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup">
                    {types.map((type) => {
                    const Icon = questionTypeIcons[type];
                    const selected = q.type === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onUpdate(q.id, { type })}
                        className={cn(
                          'flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-[13px] font-medium transition-[border-color,background-color,color] duration-150',
                          selected ? 'border-navy-900 bg-surface text-ink ring-1 ring-navy-900' : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                        )}>
                        
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{questionTypeLabel[type]}</span>
                        </button>);

                  })}
                  </div>
                </fieldset>
                <Field label="Maximum marks" htmlFor={`${q.id}-marks`} required error={errors[`${q.id}-marks`]}>
                  <Input id={`${q.id}-marks`} type="number" min={0.5} step={0.5} value={q.maxMarks || ''} onChange={(e) => onUpdate(q.id, { maxMarks: Number(e.target.value) })} invalid={!!errors[`${q.id}-marks`]} />
                </Field>
              </div>
            </motion.li>
          )}
        </AnimatePresence>
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={onAdd} leftIcon={<PlusIcon className="h-4 w-4" />}>
          Add question
        </Button>
        <p className={cn('tabular text-[13px] font-medium', balanced ? 'text-success' : 'text-warning')} aria-live="polite">
          {sum} / {draft.totalMarks} marks allocated
        </p>
      </div>
      {errors.questionsTotal &&
      <p role="alert" className="mt-3 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-[13px] text-warning">
          {errors.questionsTotal}
        </p>
      }
    </div>);

}