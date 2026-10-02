import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { RubricCriterion } from '../../types/assessment';
import { cn } from '../../utils/cn';
import { formatMarks } from '../../utils/format';
import { Button } from '../ui/Button';

interface RubricEditorProps {
  rubric: RubricCriterion[];
  onChange: (rubric: RubricCriterion[]) => void;
  maxMarks: number;
  readOnly?: boolean;
  idPrefix: string;
  showErrors?: boolean;
}

const newCriterion = (): RubricCriterion => ({ id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, criteria: '', marks: 1 });

export function rubricTotal(rubric: RubricCriterion[]): number {
  return rubric.reduce((sum, r) => sum + (Number.isFinite(r.marks) ? r.marks : 0), 0);
}

export function RubricEditor({ rubric, onChange, maxMarks, readOnly = false, idPrefix, showErrors = false }: RubricEditorProps) {
  const total = rubricTotal(rubric);
  const balanced = total === maxMarks;

  const update = (id: string, patch: Partial<RubricCriterion>) => onChange(rubric.map((r) => r.id === id ? { ...r, ...patch } : r));

  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="grid grid-cols-[1fr_96px_40px] gap-3 border-b border-line bg-canvas px-3 py-2 text-xs font-medium text-ink-muted">
          <span>Criteria</span>
          <span className="text-right">Marks</span>
          <span className="sr-only">Actions</span>
        </div>
        <ul>
          <AnimatePresence initial={false}>
            {rubric.map((r, index) => {
              const criteriaInvalid = showErrors && !r.criteria.trim();
              return (
                <motion.li
                  key={r.id}
                  layout="position"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  className="border-b border-line last:border-0">
                  
                  <div className="grid grid-cols-[1fr_96px_40px] items-center gap-3 px-3 py-2">
                    {readOnly ?
                    <span className="text-sm text-ink">{r.criteria}</span> :

                    <input
                      aria-label={`Criterion ${index + 1}`}
                      aria-invalid={criteriaInvalid || undefined}
                      id={`${idPrefix}-criteria-${index}`}
                      value={r.criteria}
                      onChange={(e) => update(r.id, { criteria: e.target.value })}
                      placeholder="e.g. Layer explanation"
                      className={cn(
                        'h-8 w-full rounded-md border bg-surface px-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15',
                        criteriaInvalid ? 'border-danger' : 'border-transparent hover:border-line'
                      )} />

                    }
                    {readOnly ?
                    <span className="tabular text-right text-sm font-medium text-ink">{formatMarks(r.marks)}</span> :

                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      aria-label={`Marks for criterion ${index + 1}`}
                      value={Number.isFinite(r.marks) ? r.marks : ''}
                      onChange={(e) => update(r.id, { marks: e.target.value === '' ? 0 : Number(e.target.value) })}
                      className="tabular h-8 w-full rounded-md border border-line bg-surface px-2.5 text-right text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15" />

                    }
                    {!readOnly ?
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => onChange(rubric.filter((x) => x.id !== r.id))}
                      disabled={rubric.length === 1}
                      aria-label={`Remove criterion ${index + 1}`}>
                      
                        <Trash2Icon className="h-3.5 w-3.5" />
                      </Button> :

                    <span />
                    }
                  </div>
                </motion.li>);

            })}
          </AnimatePresence>
        </ul>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {!readOnly ?
        <Button size="sm" variant="secondary" onClick={() => onChange([...rubric, newCriterion()])} leftIcon={<PlusIcon className="h-3.5 w-3.5" />}>
            Add criterion
          </Button> :

        <span />
        }
        <p className={cn('tabular text-[13px] font-medium', balanced ? 'text-success' : 'text-warning')} aria-live="polite">
          Rubric total {formatMarks(total)} / {formatMarks(maxMarks)} marks
          {!balanced && (total > maxMarks ? ' — over the maximum' : ' — under the maximum')}
        </p>
      </div>
    </div>);

}