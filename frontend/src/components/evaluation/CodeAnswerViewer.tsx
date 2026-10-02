import React from 'react';
import Editor from '@monaco-editor/react';
import { CircleCheckIcon, CircleXIcon, EyeOffIcon } from 'lucide-react';
import type { TestResult } from '../../types/evaluation';
import { Skeleton } from '../ui/Skeleton';

interface CodeAnswerViewerProps {
  code: string;
  language: string;
  testResults?: TestResult[];
}

export function CodeAnswerViewer({ code, language, testResults }: CodeAnswerViewerProps) {
  const passed = testResults?.filter((t) => t.passed).length ?? 0;
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="flex items-center justify-between border-b border-line bg-canvas px-3 py-2 text-xs text-ink-muted">
          <span className="font-medium text-ink">Solution.{language === 'java' ? 'java' : language}</span>
          <span className="capitalize">{language} · read-only</span>
        </div>
        <Editor
          height="340px"
          language={language}
          value={code}
          theme="vs"
          loading={<Skeleton className="h-[340px] w-full rounded-none" />}
          options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, lineNumbersMinChars: 3, padding: { top: 12 }, renderLineHighlight: 'none' }} />
        
      </div>

      {testResults &&
      <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-ink">Test cases</h3>
            <span className={passed === testResults.length ? 'tabular text-xs font-medium text-success' : 'tabular text-xs font-medium text-warning'}>
              {passed} / {testResults.length} passed
            </span>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
            {testResults.map((t) =>
          <li key={t.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                {t.passed ? <CircleCheckIcon className="h-4 w-4 text-success" aria-label="Passed" /> : <CircleXIcon className="h-4 w-4 text-danger" aria-label="Failed" />}
                <span className="flex-1 text-ink">{t.label}</span>
                {t.hidden &&
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                    <EyeOffIcon className="h-3 w-3" aria-hidden="true" />
                    Hidden
                  </span>
            }
                <span className="tabular text-xs text-ink-muted">{t.runtimeMs} ms</span>
              </li>
          )}
          </ul>
          <p className="mt-2 text-[11px] text-ink-muted">Executed by Judge0 in an isolated sandbox.</p>
        </div>
      }
    </div>);

}