import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import { CircleCheckIcon, CircleXIcon, EyeOffIcon, InfoIcon, PlayIcon } from 'lucide-react';
import { toast } from 'sonner';
import { codeLanguages, codeTemplates } from '../../data/codeTemplates';
import { submissionApi } from '../../services/submissionApi';
import type { TestCase } from '../../types/assessment';
import type { RunCodeResult } from '../../types/evaluation';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Select } from '../ui/Input';
import { Skeleton } from '../ui/Skeleton';

interface CodeAnswerEditorProps {
  code: string;
  language: string;
  testCases: TestCase[];
  onChange: (patch: {code?: string;language?: string;}) => void;
}

export function CodeAnswerEditor({ code, language, testCases, onChange }: CodeAnswerEditorProps) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunCodeResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const changeLanguage = (next: string) => {
    const untouched = code.trim() === (codeTemplates[language] ?? '').trim();
    onChange(untouched ? { language: next, code: codeTemplates[next] } : { language: next });
    if (!untouched) toast.message('Language changed', { description: 'Your existing code was kept.' });
  };

  const run = async () => {
    setRunning(true);
    setRunError(null);
    try {
      setResult(await submissionApi.runCode(code, language, testCases));
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Run failed');
    } finally {
      setRunning(false);
    }
  };

  const resultFor = (id: string) => result?.results.find((r) => r.id === id);
  const visible = testCases.filter((t) => !t.hidden);
  const hiddenCount = testCases.length - visible.length;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-3 py-2">
          <Select aria-label="Programming language" value={language} onChange={(e) => changeLanguage(e.target.value)} className="h-8 w-48 text-[13px]">
            {codeLanguages.map((l) =>
            <option key={l.value} value={l.value}>
                {l.label}
              </option>
            )}
          </Select>
          <Button size="sm" variant="primary" onClick={() => void run()} loading={running} leftIcon={<PlayIcon className="h-3.5 w-3.5" />}>
            Run code
          </Button>
        </div>
        <Editor
          height="380px"
          language={language}
          value={code}
          theme="vs"
          onChange={(value) => onChange({ code: value ?? '' })}
          loading={<Skeleton className="h-[380px] w-full rounded-none" />}
          options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, tabSize: 4, padding: { top: 12 }, automaticLayout: true }} />
        
      </div>

      <section aria-labelledby="tests-heading" className="rounded-lg border border-line">
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h3 id="tests-heading" className="text-[13px] font-semibold text-ink">
            Test cases
          </h3>
          {result &&
          <span className="tabular text-xs font-medium text-ink-soft" aria-live="polite">
              {result.results.filter((r) => r.passed).length} / {result.results.length} passed
            </span>
          }
        </header>
        <ul className="divide-y divide-line">
          {visible.map((t) => {
            const r = resultFor(t.id);
            return (
              <li key={t.id} className="grid gap-2 px-4 py-3 text-[13px] sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <div>
                  <p className="font-medium text-ink">{t.label}</p>
                  <p className="font-mono text-xs text-ink-muted">input: {t.input}</p>
                </div>
                <p className="font-mono text-xs text-ink-muted">expected: {t.expectedOutput}</p>
                <span className={cn('inline-flex items-center gap-1 text-xs font-medium', !r ? 'text-ink-muted' : r.passed ? 'text-success' : 'text-danger')}>
                  {r ? r.passed ? <CircleCheckIcon className="h-3.5 w-3.5" /> : <CircleXIcon className="h-3.5 w-3.5" /> : null}
                  {!r ? 'Not run' : r.passed ? `Passed · ${r.runtimeMs} ms` : 'Failed'}
                </span>
              </li>);

          })}
          {hiddenCount > 0 &&
          <li className="flex items-center gap-2 px-4 py-3 text-xs text-ink-muted">
              <EyeOffIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {hiddenCount} hidden test cases run after you submit
              {result && ` · ${result.results.filter((r) => r.hidden && r.passed).length}/${hiddenCount} passing in this run`}
            </li>
          }
        </ul>
        {runError && <p className="border-t border-line px-4 py-2 text-xs font-medium text-danger">{runError}</p>}
        <p className="flex items-center gap-1.5 border-t border-line bg-canvas px-4 py-2 text-[11px] text-ink-muted">
          <InfoIcon className="h-3 w-3" aria-hidden="true" />
          Demo mode: results are simulated — your code is not executed until Judge0 is connected.
        </p>
      </section>
    </div>);

}