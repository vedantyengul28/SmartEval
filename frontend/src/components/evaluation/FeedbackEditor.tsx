import React from 'react';
import { CornerDownLeftIcon } from 'lucide-react';
import { Textarea } from '../ui/Input';

interface FeedbackEditorProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  aiFeedback?: string | null;
  placeholder?: string;
  rows?: number;
}

export function FeedbackEditor({ id, label, hint, value, onChange, disabled, aiFeedback, placeholder, rows = 4 }: FeedbackEditorProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          {label}
        </label>
        {aiFeedback && !disabled && value !== aiFeedback &&
        <button type="button" onClick={() => onChange(aiFeedback)} className="inline-flex items-center gap-1 text-xs font-medium text-ai hover:underline">
            <CornerDownLeftIcon className="h-3 w-3" aria-hidden="true" />
            Use AI feedback
          </button>
        }
      </div>
      <Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} className="disabled:text-ink-soft" />
      <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
        <span>{hint}</span>
        <span className="tabular">{value.length} characters</span>
      </div>
    </div>);

}