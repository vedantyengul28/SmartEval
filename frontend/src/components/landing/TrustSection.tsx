import React from 'react';
import { trustPrinciples } from '../../data/landingContent';

export function TrustSection() {
  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-24">
        <div>
          <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">Reliability you can explain to a review committee.</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
            Automated evaluation is only useful if it is accountable. SmartEval is designed so every number can be traced back to a person and a reason.
          </p>
        </div>
        <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {trustPrinciples.map((p) =>
          <li key={p.title} className="flex gap-4 border-t border-line py-5">
              <p.icon className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
              <div>
                <h3 className="text-[15px] font-semibold text-ink">{p.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{p.text}</p>
              </div>
            </li>
          )}
        </ul>
      </div>
    </section>);

}