import { useEffect, useState } from 'react';
import { BanIcon, CircleCheckIcon, MaximizeIcon, MinimizeIcon, RotateCwIcon, TriangleAlertIcon } from 'lucide-react';
import type { ReviewException } from '../../types/operations';
import type { Student } from '../../types/user';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Field, Select } from '../ui/Input';
import { exceptionIcons } from './ExceptionList';

const OCR_THRESHOLD = 80;

interface ExceptionDetailProps {
  item: ReviewException;
  students: Student[];
  onResolve: (resolution: string, studentId?: string) => Promise<void>;
}

const severityTone = { high: 'danger', medium: 'warning', low: 'neutral' } as const;

export function ExceptionDetail({ item, students, onResolve }: ExceptionDetailProps) {
  const [studentId, setStudentId] = useState(item.suggestedStudentId ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const Icon = exceptionIcons[item.type];
  const suggested = students.find((s) => s.id === item.suggestedStudentId);
  const needsMapping = ['Student Identification Failed', 'Missing Roll Number', 'Invalid Student ID'].includes(item.type);

  useEffect(() => {
    setStudentId(item.suggestedStudentId ?? '');
    setExpanded(false);
  }, [item.id, item.suggestedStudentId]);

  const run = async (label: string, resolution: string, sid?: string) => {
    setBusy(label);
    try {
      await onResolve(resolution, sid);
    } finally {
      setBusy(null);
    }
  };

  return (
    <article aria-labelledby="exception-title">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-start gap-3">
          <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', item.resolved ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
            {item.resolved ? <CircleCheckIcon className="h-5 w-5" aria-hidden="true" /> : <Icon className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div>
            <h2 id="exception-title" className="text-[15px] font-semibold text-ink">
              {item.type}
            </h2>
            <p className="text-xs text-ink-muted">
              {item.fileName} · page {item.page}
            </p>
          </div>
        </div>
        {item.resolved ? <Badge tone="success">Resolved</Badge> : <Badge tone={severityTone[item.severity]}>{item.severity} priority</Badge>}
      </header>

      <div className="space-y-5 p-5">
        {item.resolved ?
        <p className="flex items-start gap-2 rounded-lg border border-success/25 bg-success-soft px-3 py-2.5 text-[13px] text-success">
            <CircleCheckIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {item.resolution}
          </p> :

        <p className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2.5 text-[13px] text-warning">
            <TriangleAlertIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Problem:</strong> {item.problem}
            </span>
          </p>
        }

        <div className="grid gap-5 xl:grid-cols-2">
          <figure>
            <div className="mb-2 flex items-center justify-between">
              <figcaption className="text-xs font-medium text-ink-muted">Scanned page</figcaption>
              <Button size="icon-sm" variant="ghost" onClick={() => setExpanded((e) => !e)} aria-label={expanded ? 'Show page header only' : 'Show full page'}>
                {expanded ? <MinimizeIcon className="h-3.5 w-3.5" /> : <MaximizeIcon className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <div className={cn('overflow-auto rounded-lg border border-line bg-subtle transition-[max-height] duration-300', expanded ? 'max-h-[640px]' : 'max-h-[300px]')}>
              <img src={item.scanUrl} alt={`Scanned page ${item.page} from ${item.fileName}`} className="block w-full" />
            </div>
          </figure>

          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-ink-muted">Detected roll number</p>
              <div className="mt-1 flex items-end justify-between gap-3">
                <p className={cn('font-mono text-2xl font-medium', item.detectedRollNo ? 'text-ink' : 'text-ink-muted')}>{item.detectedRollNo ?? 'Not found'}</p>
                <span className={cn('tabular text-sm font-semibold', item.confidence >= OCR_THRESHOLD ? 'text-success' : 'text-danger')}>{item.confidence}%</span>
              </div>
              <div className="relative mt-2 h-1.5 rounded-full bg-subtle" role="img" aria-label={`Confidence ${item.confidence}%, threshold ${OCR_THRESHOLD}%`}>
                <div className={cn('h-full rounded-full', item.confidence >= OCR_THRESHOLD ? 'bg-success' : 'bg-danger')} style={{ width: `${item.confidence}%` }} />
                <span className="absolute -top-1 h-3.5 w-px bg-ink" style={{ left: `${OCR_THRESHOLD}%` }} aria-hidden="true" />
              </div>
              <p className="mt-1 text-[11px] text-ink-muted">Threshold for automatic mapping: {OCR_THRESHOLD}%</p>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-muted">Detected text</p>
              <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 font-mono text-[12px] leading-relaxed text-ink-soft">
                {item.detectedText || 'No text could be extracted.'}
              </pre>
            </div>

            {!item.resolved &&
            <div className="border-t border-line pt-4">
                {needsMapping ?
              <>
                    <Field
                  label="Map this page to student"
                  htmlFor="map-student"
                  hint={suggested ? `Suggested: ${suggested.rollNo} · ${suggested.name} (closest match)` : 'No confident match — choose from the class roster.'}>
                  
                      <Select id="map-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                        <option value="">Select a student…</option>
                        {students.map((s) =>
                    <option key={s.id} value={s.id}>
                            {s.rollNo} · {s.name}
                          </option>
                    )}
                      </Select>
                    </Field>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="accent" disabled={!studentId} loading={busy === 'map'} onClick={() => void run('map', 'Mapped manually', studentId)}>
                        Confirm Mapping
                      </Button>
                      <Button variant="ghost" loading={busy === 'blank'} leftIcon={<BanIcon className="h-4 w-4" />} onClick={() => void run('blank', 'Marked as blank / extra page')}>
                        Mark as blank page
                      </Button>
                    </div>
                  </> :

              <div className="flex flex-wrap gap-2">
                    {item.type === 'Unreadable Handwriting' &&
                <Button variant="primary" loading={busy === 'manual'} onClick={() => void run('manual', 'Sent to manual grading', item.suggestedStudentId ?? undefined)}>
                        Send to manual grading
                      </Button>
                }
                    {item.type === 'OCR Failure' &&
                <Button variant="primary" loading={busy === 'ocr'} leftIcon={<RotateCwIcon className="h-4 w-4" />} onClick={() => void run('ocr', 'OCR re-run with skew correction')}>
                        Retry OCR with deskew
                      </Button>
                }
                    {item.type === 'Processing Failure' &&
                <Button variant="primary" loading={busy === 'retry'} leftIcon={<RotateCwIcon className="h-4 w-4" />} onClick={() => void run('retry', 'AI evaluation re-queued', item.suggestedStudentId ?? undefined)}>
                        Retry evaluation
                      </Button>
                }
                    {item.type === 'Question Mapping Failed' &&
                <Button variant="primary" loading={busy === 'note'} onClick={() => void run('note', 'Noted — teacher to confirm question mapping')}>
                        Note for teacher to confirm mapping
                      </Button>
                }
                    <Button variant="secondary" loading={busy === 'rescan'} onClick={() => void run('rescan', 'Rescan requested from exam cell')}>
                      Request rescan
                    </Button>
                  </div>
              }
              </div>
            }
          </div>
        </div>
      </div>
    </article>);

}