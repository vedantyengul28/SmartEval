import React from 'react';
import { features } from '../../data/landingContent';

export function FeatureGrid() {
  return (
    <section id="features" className="scroll-mt-16 border-b border-line">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <h2 className="max-w-2xl font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
          Built for how departments actually evaluate.
        </h2>
        <div className="mt-12 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) =>
          <div key={f.title} className="border-t border-line py-6">
              <f.icon className="h-5 w-5 text-accent" aria-hidden="true" />
              <h3 className="mt-4 text-[15px] font-semibold text-ink">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{f.text}</p>
            </div>
          )}
        </div>
      </div>
    </section>);

}