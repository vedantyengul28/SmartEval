import React, { useState, type KeyboardEvent } from 'react';
import { XIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface TagInputProps {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  tone?: 'accent' | 'neutral';
  disabled?: boolean;
}

/** Type and press Enter (or comma) to add a tag. Backspace removes the last one. */
export function TagInput({ id, value, onChange, placeholder = 'Type and press Enter', tone = 'neutral', disabled }: TagInputProps) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const next = draft.trim().replace(/,$/, '');
    if (next && !value.includes(next)) onChange([...value, next]);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add();
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div
      className={cn(
        'flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15',
        disabled && 'bg-canvas'
      )}>
      
      {value.map((tag) =>
      <span
        key={tag}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium',
          tone === 'accent' ? 'bg-accent-soft text-accent' : 'bg-subtle text-ink-soft'
        )}>
        
          {tag}
          {!disabled &&
        <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} aria-label={`Remove ${tag}`} className="rounded opacity-70 hover:opacity-100">
              <XIcon className="h-3 w-3" />
            </button>
        }
        </span>
      )}
      {!disabled &&
      <input
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={add}
        placeholder={value.length ? '' : placeholder}
        className="min-w-[140px] flex-1 bg-transparent px-1 text-sm text-ink placeholder:text-ink-muted/80 focus:outline-none" />

      }
    </div>);

}