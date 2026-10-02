import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CheckIcon,
  ChartColumnIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  EyeIcon,
  InboxIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ScanSearchIcon,
  XIcon } from
'lucide-react';
import { useCountUp } from '../../hooks/useCountUp';
import { cn } from '../../utils/cn';

const matched = ['Normalization', 'Redundancy reduction', 'Normal forms'];

/** A faithful, lightly animated miniature of the evaluation workspace. */
export function HeroPreview() {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState(reduceMotion ? 3 : 0);
  const marks = useCountUp(phase >= 1 ? 8 : 0, 0.6);

  useEffect(() => {
    if (reduceMotion) return;
    const timers = [600, 1500, 3200].map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms));
    return () => timers.forEach(window.clearTimeout);
  }, [reduceMotion]);

  const approved = phase >= 3;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-pop" aria-label="Preview of the SmartEval evaluation workspace" role="img">
      <div className="flex">
        {/* Mini sidebar */}
        <div className="hidden w-14 shrink-0 flex-col items-center gap-4 bg-navy-900 py-4 sm:flex" aria-hidden="true">
          <div className="h-7 w-7 rounded-md bg-white/10" />
          {[LayoutDashboardIcon, ClipboardListIcon, InboxIcon, ScanSearchIcon, LayersIcon, ChartColumnIcon].map((Icon, i) =>
          <span key={i} className={cn('flex h-8 w-8 items-center justify-center rounded-md', i === 3 ? 'bg-white/10 text-white' : 'text-navy-400')}>
              <Icon className="h-4 w-4" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="min-w-0">
              <p className="text-[11px] text-ink-muted">DBMS Internal Assessment · Q1 · 10 marks</p>
              <p className="truncate text-sm font-semibold text-ink">Explain normalization. Describe 1NF, 2NF and 3NF with examples.</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-ink-muted md:inline">Rahul Patil · 220104</span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={approved ? 'approved' : 'review'}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
                    approved ? 'bg-success-soft text-success ring-success/20' : 'bg-warning-soft text-warning ring-warning/25'
                  )}>
                  
                  {approved ? <CircleCheckIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
                  {approved ? 'Approved' : 'Needs Review'}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div className="grid md:grid-cols-[1.1fr_1fr]">
            {/* Student answer */}
            <div className="border-b border-line p-5 md:border-b-0 md:border-r">
              <p className="text-xs font-medium text-ink-muted">Student answer</p>
              <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-ink-soft">
                <p>
                  <mark className={cn('rounded px-0.5 transition-colors duration-300', phase >= 2 ? 'bg-accent-soft text-ink' : 'bg-transparent text-ink-soft')}>Normalization</mark> is a
                  technique used to organise data into tables so that{' '}
                  <mark className={cn('rounded px-0.5 transition-colors duration-300', phase >= 2 ? 'bg-accent-soft text-ink' : 'bg-transparent text-ink-soft')}>redundancy is reduced</mark> and
                  data stays consistent.
                </p>
                <p>
                  <strong className="font-medium text-ink">2NF:</strong> all non-key attributes must depend on the whole primary key. If CourseName depends only on CourseID, it is a partial
                  dependency.
                </p>
                <p>
                  <strong className="font-medium text-ink">3NF:</strong>{' '}
                  <span className={cn('underline decoration-dashed underline-offset-4 transition-colors duration-300', phase >= 2 ? 'decoration-danger/60' : 'decoration-transparent')}>
                    the table should not have any dependency between non-key columns.
                  </span>
                </p>
              </div>
            </div>

            {/* AI + teacher */}
            <div className="space-y-3 bg-canvas/60 p-5">
              <div className="rounded-xl border border-dashed border-ai/40 bg-ai-soft/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ai">
                    <ScanSearchIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    AI suggestion
                  </span>
                  <span className="text-[11px] text-ink-muted">Similarity 0.82</span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-4">
                  <p className="tabular text-3xl font-semibold text-ai">
                    {marks.toFixed(0)}
                    <span className="text-base text-ink-muted"> / 10</span>
                  </p>
                  <div className="w-28">
                    <div className="flex justify-between text-[11px] text-ink-muted">
                      <span>Confidence</span>
                      <span className="tabular">{phase >= 1 ? '86%' : '—'}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                      <motion.div className="h-full rounded-full bg-ai" initial={{ width: 0 }} animate={{ width: phase >= 1 ? '86%' : 0 }} transition={{ duration: 0.3 }} />
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {matched.map((c, i) =>
                  <motion.span
                    key={c}
                    initial={{ opacity: 0, y: 3 }}
                    animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 }}
                    transition={{ duration: 0.18, delay: i * 0.05 }}
                    className="inline-flex items-center gap-1 rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-medium text-success">
                    
                      <CheckIcon className="h-3 w-3" aria-hidden="true" />
                      {c}
                    </motion.span>
                  )}
                  <motion.span
                    initial={{ opacity: 0, y: 3 }}
                    animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 }}
                    transition={{ duration: 0.18, delay: 0.15 }}
                    className="inline-flex items-center gap-1 rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-medium text-danger">
                    
                    <XIcon className="h-3 w-3" aria-hidden="true" />
                    3NF explanation
                  </motion.span>
                </div>
              </div>

              <div className={cn('rounded-xl border bg-surface p-4 transition-colors duration-300', approved ? 'border-success/40' : 'border-navy-900/80')}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Teacher decision</span>
                  <span className="text-[11px] text-ink-muted">{approved ? 'Visible to student' : 'Not yet published'}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="tabular text-3xl font-semibold text-ink">
                    7.5<span className="text-base text-ink-muted"> / 10</span>
                  </p>
                  <span
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-200',
                      approved ? 'bg-success-soft text-success' : 'bg-navy-900 text-white'
                    )}>
                    
                    {approved ? <CircleCheckIcon className="h-3.5 w-3.5" /> : null}
                    {approved ? 'Approved' : 'Approve result'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>);

}