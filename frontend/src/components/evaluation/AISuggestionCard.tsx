import React, { useState } from 'react';
import { CheckIcon, CopyIcon, InfoIcon, ScanSearchIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { AIEvaluation } from '../../types/evaluation';
import { formatMarks, timeAgo } from '../../utils/format';
import { ProgressBar } from '../ui/ProgressBar';
import { Tooltip } from '../ui/Tooltip';
import { RubricBreakdown } from './RubricBreakdown';

/** Visually distinct "draft" treatment: dashed indigo border, labelled as a suggestion. */
export function AISuggestionCard({ evaluation: e }: {evaluation: AIEvaluation;}) {
  const [copied, setCopied] = useState(false);
  const lowConfidence = e.confidence < 0.7;

  const copyFeedback = async () => {
    try {
      await navigator.clipboard.writeText(e.feedback);
      setCopied(true);
      toast.success('Feedback copied');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error('Clipboard is not available in this browser');
    }
  };

  return (
    <section aria-labelledby="ai-heading" className="rounded-xl border border-dashed border-ai/45 bg-ai-soft/40">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-ai/30 px-5 py-3.5">
        <div>
          <h2 id="ai-heading" className="inline-flex items-center gap-2 text-[15px] font-semibold text-ai">
            <ScanSearchIcon className="h-4 w-4" aria-hidden="true" />
            AI suggestion
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">Suggestion only — never shown to the student. Evaluated {timeAgo(e.evaluatedAt)}.</p>
        </div>
        <Tooltip label={e.model}>
          <span tabIndex={0} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-ink-muted hover:bg-surface">
            <InfoIcon className="h-3 w-3" aria-hidden="true" />
            Model details
          </span>
        </Tooltip>
      </header>

      <div className="space-y-5 p-5">
        <dl className="grid grid-cols-3 gap-4">
          <div>
            <dt className="text-[11px] text-ink-muted">Suggested marks</dt>
            <dd className="tabular mt-0.5 text-[28px] font-semibold leading-none text-ai">
              {formatMarks(e.suggestedMarks)}
              <span className="text-base font-medium text-ink-muted"> / {e.maxMarks}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">Confidence</dt>
            <dd className="mt-1">
              <span className={lowConfidence ? 'tabular text-lg font-semibold text-warning' : 'tabular text-lg font-semibold text-ink'}>{Math.round(e.confidence * 100)}%</span>
              <ProgressBar value={e.confidence * 100} size="sm" tone={lowConfidence ? 'warning' : 'ai'} className="mt-1.5" label="AI confidence" />
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-[11px] text-ink-muted">
              Semantic similarity
            </dt>
            <dd className="tabular mt-1 text-lg font-semibold text-ink">{e.similarity.toFixed(2)}</dd>
            <p className="text-[11px] text-ink-muted">vs. model answer</p>
          </div>
        </dl>

        {lowConfidence &&
        <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-[13px] text-warning">
            Low confidence — the AI is unsure about this answer. Read it carefully before deciding.
          </p>
        }

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-medium text-ink-muted">Matched concepts</h3>
            <ul className="mt-2 space-y-1.5">
              {e.matchedConcepts.map((c) =>
              <li key={c} className="flex items-start gap-2 text-[13px] text-ink">
                  <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  {c}
                </li>
              )}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-medium text-ink-muted">Missing concepts</h3>
            {e.missingConcepts.length ?
            <ul className="mt-2 space-y-1.5">
                {e.missingConcepts.map((c) =>
              <li key={c} className="flex items-start gap-2 text-[13px] text-ink">
                    <XIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
                    {c}
                  </li>
              )}
              </ul> :

            <p className="mt-2 text-[13px] text-ink-muted">None — all expected concepts found.</p>
            }
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-ink-muted">AI feedback</h3>
            <Tooltip label={copied ? 'Copied' : 'Copy feedback'}>
              <button type="button" onClick={() => void copyFeedback()} aria-label="Copy AI feedback" className="rounded-md p-1 text-ink-muted transition-colors hover:bg-surface hover:text-ink">
                {copied ? <CheckIcon className="h-3.5 w-3.5 text-success" /> : <CopyIcon className="h-3.5 w-3.5" />}
              </button>
            </Tooltip>
          </div>
          <blockquote className="mt-1.5 border-l-2 border-ai/40 pl-3 text-[13.5px] leading-relaxed text-ink-soft">“{e.feedback}”</blockquote>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-medium text-ink-muted">Rubric breakdown</h3>
          <RubricBreakdown rubric={e.rubric} />
        </div>
      </div>
    </section>);

}