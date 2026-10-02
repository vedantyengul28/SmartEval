import React from 'react';
import { ArrowRightIcon, ScanSearchIcon, UserCheckIcon } from 'lucide-react';

const aiDoes = ['Suggests marks per rubric criterion', 'Flags matched and missing concepts', 'Drafts feedback for the student', 'Reports its own confidence'];
const teacherDoes = ['Accepts or changes the marks', 'Rewrites or extends feedback', 'Adds private comments', 'Approves — and only then publishes'];

export function CollaborationSection() {
  return (
    <section className="border-b border-line">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="max-w-2xl">
          <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">AI assists. Teachers decide.</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
            The interface never blurs the line. AI output is always labelled as a suggestion; your decision is always the one that counts.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr]">
          <div className="rounded-2xl border border-dashed border-ai/40 bg-ai-soft/50 p-7">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-ai">
              <ScanSearchIcon className="h-4 w-4" aria-hidden="true" />
              AI suggestion
            </p>
            <p className="mt-1 text-sm text-ink-muted">Draft — never shown to students</p>
            <ul className="mt-6 space-y-3">
              {aiDoes.map((item) =>
              <li key={item} className="border-t border-ai/15 pt-3 text-[15px] text-ink-soft">
                  {item}
                </li>
              )}
            </ul>
          </div>
          <div className="flex items-center justify-center text-ink-muted" aria-hidden="true">
            <ArrowRightIcon className="h-5 w-5 rotate-90 lg:rotate-0" />
          </div>
          <div className="rounded-2xl border-2 border-navy-900 bg-surface p-7">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              <UserCheckIcon className="h-4 w-4" aria-hidden="true" />
              Teacher decision
            </p>
            <p className="mt-1 text-sm text-ink-muted">Final — the only result students see</p>
            <ul className="mt-6 space-y-3">
              {teacherDoes.map((item) =>
              <li key={item} className="border-t border-line pt-3 text-[15px] text-ink">
                  {item}
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>);

}