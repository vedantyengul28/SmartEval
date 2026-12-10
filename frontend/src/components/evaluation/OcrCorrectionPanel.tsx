import { useEffect, useState } from 'react';
import { ChevronDownIcon, ScanTextIcon, SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import { evaluationApi } from '../../services/evaluationApi';
import type { EvaluationDetail } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Field, Select, Textarea } from '../ui/Input';

interface OcrCorrectionPanelProps {
  detail: EvaluationDetail;
  onReload: () => void;
}

/**
 * Teacher-only correction tools for an offline (scanned) answer sheet:
 * fix the OCR transcript and re-point scanned pages at the right question.
 * Both actions update stored data only — no mark is ever changed here.
 */
export function OcrCorrectionPanel({ detail, onReload }: OcrCorrectionPanelProps) {
  const answerId = detail.submission.id;
  const stored = detail.submission.ocrText ?? '';
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(stored);
  const [savingText, setSavingText] = useState(false);
  const [savingPage, setSavingPage] = useState<string | null>(null);

  useEffect(() => {
    setText(stored);
  }, [answerId, stored]);

  const pages = detail.pages ?? [];
  const questions = detail.assessmentQuestions ?? [];
  const questionLabel = (id: string | null) => {
    const q = questions.find((item) => item.id === id);
    return q ? `Q${q.number}` : 'Unmapped';
  };

  const saveText = async () => {
    setSavingText(true);
    try {
      await evaluationApi.updateOcrText(answerId, text);
      toast.success('OCR text saved', { description: 'Re-run the AI evaluation to score the corrected transcript.' });
      onReload();
    } catch (err) {
      toast.error('Could not save OCR text', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSavingText(false);
    }
  };

  const movePage = async (pageId: string, questionId: string) => {
    setSavingPage(pageId);
    try {
      await evaluationApi.remapPage(answerId, pageId, questionId);
      toast.success('Question mapping updated');
      onReload();
    } catch (err) {
      toast.error('Could not update the mapping', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSavingPage(null);
    }
  };

  const dirty = text !== stored;

  return (
    <section className="mt-4 rounded-xl border border-line bg-surface shadow-card" aria-labelledby="ocr-correction-heading">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
      >
        <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <ScanTextIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          Correct OCR &amp; question mapping
        </span>
        <ChevronDownIcon
          className={cn('h-4 w-4 text-ink-muted transition-transform duration-200', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="space-y-5 border-t border-line p-5">
          <Field
            label="Extracted (OCR) text"
            htmlFor="ocr-text"
            hint="Fix recognition mistakes here, then re-run the AI evaluation so the score uses the corrected text."
            action={
              <Button
                size="sm"
                variant="primary"
                leftIcon={<SaveIcon className="h-3.5 w-3.5" />}
                loading={savingText}
                disabled={!dirty}
                onClick={() => void saveText()}
              >
                Save text
              </Button>
            }
          >
            <Textarea
              id="ocr-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={8}
              placeholder="No text was extracted from this answer sheet."
            />
          </Field>

          {pages.length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink">Scanned pages</p>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {pages.map((page) => (
                  <li key={page.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] text-ink">
                        Page {page.pageNumber} · {page.fileName}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Currently {questionLabel(page.questionId)} · OCR {Math.round(page.ocrConfidence * 100)}%
                      </p>
                    </div>
                    <div className="w-40 shrink-0">
                      <Select
                        aria-label={`Question for page ${page.pageNumber}`}
                        value={page.questionId ?? ''}
                        disabled={savingPage === page.id}
                        onChange={(event) => event.target.value && void movePage(page.id, event.target.value)}
                      >
                        <option value="" disabled>
                          Unmapped
                        </option>
                        {questions.map((q) => (
                          <option key={q.id} value={q.id}>
                            Q{q.number}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
