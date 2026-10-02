import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CircleCheckIcon, PencilIcon, ScanSearchIcon, ShieldCheckIcon, UserCheckIcon } from 'lucide-react';
import type { AIEvaluation } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { formatDateTime, formatMarks } from '../../utils/format';
import { Button } from '../ui/Button';
import { FeedbackEditor } from './FeedbackEditor';
import { MarksEditor } from './MarksEditor';
import type { EvaluationReviewState } from './useEvaluationReview';

interface TeacherReviewPanelProps {
  review: EvaluationReviewState;
  evaluation: AIEvaluation | null;
}

/** The teacher's final decision — solid navy treatment, distinct from the AI draft. */
export function TeacherReviewPanel({ review: r, evaluation }: TeacherReviewPanelProps) {
  const approved = r.mode === 'approved';
  const editable = r.mode === 'editing';
  const canApprove = r.mode === 'accepted' || r.mode === 'editing';

  return (
    <section aria-labelledby="teacher-heading" className={cn('overflow-hidden rounded-xl border-2 bg-surface shadow-card transition-colors duration-300', approved ? 'border-success/60' : 'border-navy-900')}>
      <header className={cn('flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 transition-colors duration-300', approved ? 'bg-success-soft' : 'bg-navy-900')}>
        <div>
          <h2 id="teacher-heading" className={cn('inline-flex items-center gap-2 text-[15px] font-semibold', approved ? 'text-success' : 'text-white')}>
            {approved ? <CircleCheckIcon className="h-4 w-4" aria-hidden="true" /> : <UserCheckIcon className="h-4 w-4" aria-hidden="true" />}
            {approved ? 'Approved — final result' : 'Your decision'}
          </h2>
          <p className={cn('mt-0.5 text-xs', approved ? 'text-success' : 'text-navy-300')}>
            {approved && r.review ?
            `Approved by ${r.review.reviewedBy} · ${formatDateTime(r.review.reviewedAt)}` :
            'Final marks and feedback are what the student will see.'}
          </p>
        </div>
        {!approved &&
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white">
            {r.mode === 'pending' ? 'Awaiting decision' : r.mode === 'accepted' ? 'AI suggestion accepted' : 'Editing'}
          </span>
        }
      </header>

      <div className="space-y-5 p-5">
        <MarksEditor value={r.marks} onChange={r.setMarks} max={r.maxMarks} suggested={r.suggested} delta={r.delta} disabled={!editable} error={editable ? r.marksError : null} />
        <FeedbackEditor
          id="teacher-feedback"
          label="Teacher feedback"
          hint="Visible to the student"
          value={r.feedback}
          onChange={r.setFeedback}
          disabled={!editable}
          aiFeedback={evaluation?.feedback}
          placeholder="Explain what was done well and what was missing." />
        
        <FeedbackEditor
          id="teacher-comments"
          label="Comments"
          hint="Shown to the student under your feedback"
          value={r.comments}
          onChange={r.setComments}
          disabled={!editable}
          rows={2}
          placeholder="Optional — e.g. why you changed the AI's marks." />
        

        <AnimatePresence mode="wait" initial={false}>
          {approved ?
          <motion.div
            key="approved"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-start gap-3 rounded-lg border border-success/25 bg-success-soft/60 px-4 py-3 text-[13px] text-ink-soft">
            
              <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <p>
                Final mark <strong className="tabular text-ink">{formatMarks(r.marks)} / {r.maxMarks}</strong>
                {r.suggested !== null && r.delta !== 0 && r.delta !== null && <> — adjusted {r.delta > 0 ? 'up' : 'down'} from the AI's {formatMarks(r.suggested)}</>}. It will be released to the
                student when results are published.
              </p>
            </motion.div> :

          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-2">
                {evaluation &&
              <Button variant="ai" onClick={r.acceptSuggestion} disabled={r.mode === 'accepted'} leftIcon={<ScanSearchIcon className="h-4 w-4" />}>
                    Accept AI Suggestion
                  </Button>
              }
                <Button variant="secondary" onClick={r.startEditing} disabled={editable} leftIcon={<PencilIcon className="h-4 w-4" />}>
                  Edit Evaluation
                </Button>
                <Button variant="accent" onClick={r.requestApproval} disabled={!canApprove} leftIcon={<CircleCheckIcon className="h-4 w-4" />} className="sm:ml-auto">
                  Approve Result
                </Button>
              </div>
              {!canApprove && <p className="text-xs text-ink-muted">{evaluation ? 'Accept or edit the AI suggestion before approving.' : 'Grade this answer manually, then approve.'}</p>}
            </motion.div>
          }
        </AnimatePresence>
      </div>
    </section>);

}