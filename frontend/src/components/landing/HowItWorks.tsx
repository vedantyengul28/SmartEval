import React from 'react';
import { workflowSteps } from '../../data/landingContent';

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 border-b border-line">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="max-w-2xl">
          <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">How SmartEval works</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">
            Four stages, in a fixed order. Automation does the repetitive part, the AI drafts, and you make every final call.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-10 md:grid-cols-4 md:gap-6">
          <div className="absolute left-[15px] top-4 hidden h-px w-[calc(100%-30px)] bg-line-strong md:block" aria-hidden="true" />
          {workflowSteps.map((step, i) => {
            const last = i === workflowSteps.length - 1;
            return (
              <li key={step.title} className="relative flex gap-4 md:block">
                <span
                  className={
                  last ?
                  'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white' :
                  'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-canvas text-sm font-semibold text-ink'
                  }>
                  
                  {i + 1}
                </span>
                <div className="md:mt-5">
                  <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{step.text}</p>
                </div>
              </li>);

          })}
        </ol>
      </div>
    </section>);

}