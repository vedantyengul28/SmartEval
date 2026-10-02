import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckIcon, CircleCheckIcon, CircleXIcon } from 'lucide-react';
import { LANDING_SCAN_URL, evaluationTypes, type EvaluationTypeId } from '../../data/landingContent';
import { SegmentedControl } from '../ui/SegmentedControl';

function TypeVisual({ id }: {id: EvaluationTypeId;}) {
  if (id === 'handwritten') {
    return (
      <div className="grid grid-cols-2 gap-3">
        <img src={LANDING_SCAN_URL} alt="Scanned handwritten answer on three-schema architecture" className="h-64 w-full rounded-lg border border-line object-cover object-top" />
        <div className="rounded-lg border border-line bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
          <p className="mb-2 font-sans text-[11px] font-medium text-ink-muted">OCR text · 94% confidence</p>
          <p>1. External level (view level)</p>
          <p className="text-ink-muted">- Represents the user's view…</p>
          <p className="mt-1">2. Conceptual level</p>
          <p className="text-ink-muted">- Overall logical structure…</p>
          <p className="mt-1">3. Internal level</p>
          <p className="text-ink-muted">- Physical storage structure…</p>
        </div>
      </div>);

  }
  if (id === 'programming') {
    return (
      <div className="overflow-hidden rounded-lg border border-navy-800 bg-navy-950">
        <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-navy-200">
          <code>
            <span className="text-[#B4BBF7]">public static boolean</span> isPalindrome(String s) {'{\n'}
            {'  '}<span className="text-[#B4BBF7]">int</span> left = 0, right = s.length() - 1;{'\n'}
            {'  '}<span className="text-[#B4BBF7]">while</span> (left {'<'} right) {'{\n'}
            {'    '}<span className="text-navy-400">{'// skip non-alphanumeric, compare'}</span>{'\n'}
            {'  }\n'}
            {'  '}<span className="text-[#B4BBF7]">return true</span>;{'\n'}
            {'}'}
          </code>
        </pre>
        <ul className="border-t border-white/10 bg-navy-900 px-4 py-3 text-[12px]">
          {['Mixed punctuation', 'Not a palindrome', 'Empty string', 'Hidden case 1'].map((t, i) =>
          <li key={t} className="flex items-center justify-between py-0.5 text-navy-200">
              <span className="flex items-center gap-2">
                {i === 3 ? <CircleXIcon className="h-3.5 w-3.5 text-[#F59E9E]" /> : <CircleCheckIcon className="h-3.5 w-3.5 text-[#4FD1AE]" />}
                {t}
              </span>
              <span className="tabular text-navy-400">{i + 2} ms</span>
            </li>
          )}
        </ul>
      </div>);

  }
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <p className="text-[13px] leading-relaxed text-ink-soft">
        “<mark className="rounded bg-accent-soft px-0.5 text-ink">Normalization</mark> organises data to{' '}
        <mark className="rounded bg-accent-soft px-0.5 text-ink">reduce redundancy</mark> and avoid{' '}
        <mark className="rounded bg-accent-soft px-0.5 text-ink">update anomalies</mark>. In 2NF every non-key attribute depends on the whole key…”
      </p>
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-center">
        {[
        ['Similarity', '0.82'],
        ['Confidence', '86%'],
        ['Suggested', '8 / 10']].
        map(([k, v]) =>
        <div key={k}>
            <dt className="text-[11px] text-ink-muted">{k}</dt>
            <dd className="tabular mt-0.5 text-lg font-semibold text-ai">{v}</dd>
          </div>
        )}
      </dl>
    </div>);

}

export function EvaluationTypes() {
  const [active, setActive] = useState<EvaluationTypeId>('text');
  const current = evaluationTypes.find((t) => t.id === active) ?? evaluationTypes[0];

  return (
    <section id="types" className="scroll-mt-16 border-b border-line bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">Three kinds of answers. One review flow.</h2>
          </div>
          <SegmentedControl
            label="Evaluation type"
            value={active}
            onChange={setActive}
            options={evaluationTypes.map((t) => ({ value: t.id, label: t.label }))} />
          
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="mt-12 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            
            <div>
              <h3 className="text-2xl font-semibold tracking-tight text-ink">{current.heading}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{current.text}</p>
              <ol className="mt-8 space-y-0">
                {current.pipeline.map((step, i) =>
                <li key={step} className="flex items-center gap-3 border-t border-line py-3 text-sm text-ink">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <CheckIcon className="h-3 w-3" aria-hidden="true" />
                    </span>
                    {step}
                    {i === current.pipeline.length - 1 && <span className="ml-auto text-xs text-ink-muted">Always a teacher</span>}
                  </li>
                )}
              </ol>
            </div>
            <TypeVisual id={active} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>);

}