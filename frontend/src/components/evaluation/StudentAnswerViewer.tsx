import React, { useMemo, useState } from 'react';
import type { Question } from '../../types/assessment';
import type { AIEvaluation, Submission } from '../../types/evaluation';
import { CodeAnswerViewer } from './CodeAnswerViewer';
import { OCRViewer } from './OCRViewer';

interface StudentAnswerViewerProps {
  submission: Submission;
  question: Question;
  evaluation: AIEvaluation | null;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Renders text with expected keywords / matched concepts highlighted. */
function HighlightedAnswer({ text, terms }: {text: string;terms: string[];}) {
  const parts = useMemo(() => {
    const cleaned = terms.map((t) => t.trim()).filter((t) => t.length > 3);
    if (!cleaned.length) return [text];
    const pattern = new RegExp(`(${cleaned.map(escapeRegExp).join('|')})`, 'gi');
    return text.split(pattern);
  }, [text, terms]);
  const lower = terms.map((t) => t.toLowerCase());

  return (
    <p className="whitespace-pre-line text-[14.5px] leading-[1.75] text-ink">
      {parts.map((part, i) =>
      lower.includes(part.toLowerCase()) ?
      <mark key={i} className="rounded bg-accent-soft px-0.5 text-ink">
            {part}
          </mark> :

      <React.Fragment key={i}>{part}</React.Fragment>

      )}
    </p>);

}

export function StudentAnswerViewer({ submission: s, question, evaluation }: StudentAnswerViewerProps) {
  const [highlight, setHighlight] = useState(true);
  const terms = [...question.keywords, ...(evaluation?.matchedConcepts ?? [])];
  const wordCount = s.answerText?.trim().split(/\s+/).length ?? 0;

  return (
    <section aria-labelledby="answer-heading" className="rounded-xl border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <h2 id="answer-heading" className="text-[15px] font-semibold text-ink">
          Student answer
        </h2>
        {s.questionType === 'text' && s.answerText &&
        <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-muted">
            <input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} className="h-3.5 w-3.5 accent-accent" />
            Highlight concepts
          </label>
        }
      </header>
      <div className="p-5">
        {s.questionType === 'text' && (
        s.answerText ?
        <>
              {highlight ? <HighlightedAnswer text={s.answerText} terms={terms} /> : <p className="whitespace-pre-line text-[14.5px] leading-[1.75] text-ink">{s.answerText}</p>}
              <p className="tabular mt-5 border-t border-line pt-3 text-xs text-ink-muted">
                {wordCount} words · {s.answerText.length} characters
              </p>
            </> :

        <p className="text-sm text-ink-muted">No typed answer was submitted.</p>)
        }
        {s.questionType === 'handwritten' && (
        s.scanPages?.length ?
        <OCRViewer pages={s.scanPages} ocrText={s.ocrText} confidence={s.ocrConfidence} /> :

        <p className="text-sm text-ink-muted">No scanned pages are attached to this submission.</p>)
        }
        {s.questionType === 'programming' && <CodeAnswerViewer code={s.code ?? ''} language={s.language ?? 'java'} testResults={evaluation?.testResults} />}
      </div>
    </section>);

}