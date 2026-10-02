import React from 'react';
import { Textarea } from '../ui/Input';

interface TextAnswerEditorProps {
  questionId: string;
  value: string;
  onChange: (value: string) => void;
  maxMarks: number;
}

export function TextAnswerEditor({ questionId, value, onChange, maxMarks }: TextAnswerEditorProps) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const target = maxMarks >= 10 ? '200–350' : '80–150';
  return (
    <div className="flex h-full flex-col">
      <label htmlFor={`answer-${questionId}`} className="mb-1.5 text-[13px] font-medium text-ink">
        Your answer
      </label>
      <Textarea
        id={`answer-${questionId}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Write your answer here. Use paragraphs and examples where they help."
        className="min-h-[380px] flex-1 resize-y text-[15px] leading-relaxed" />
      
      <div className="tabular mt-2 flex justify-between text-xs text-ink-muted">
        <span>Suggested length: {target} words</span>
        <span>
          {words} words · {value.length} characters
        </span>
      </div>
    </div>);

}