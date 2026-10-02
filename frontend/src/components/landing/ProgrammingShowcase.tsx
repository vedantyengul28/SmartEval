import React from 'react';

const points = [
{ title: 'Real test execution', text: 'Code runs in an isolated Judge0 sandbox against visible and hidden test cases.' },
{ title: 'More than pass / fail', text: 'Rubric criteria for approach, efficiency, edge cases and readability.' },
{ title: 'Feedback on the code itself', text: 'Notes such as “guard against null input” point to the exact gap.' }];


export function ProgrammingShowcase() {
  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-24">
        <div>
          <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">Programming evaluation that reads the code.</h2>
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {points.map((p) =>
            <div key={p.title} className="py-4">
                <dt className="text-[15px] font-semibold text-ink">{p.title}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-soft">{p.text}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="overflow-hidden rounded-2xl border border-line shadow-pop">
          <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2.5 text-xs text-ink-muted">
            <span className="font-medium text-ink">Vikram Rao · Solution.java</span>
            <span>Java 17</span>
          </div>
          <pre className="overflow-x-auto bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-200">
            <code>
              <span className="text-[#B4BBF7]">public static boolean</span> isPalindrome(String s) {'{\n'}
              {'    '}String clean = s.toLowerCase();{'\n'}
              {'    '}String reversed = <span className="text-[#B4BBF7]">new</span> StringBuilder(clean).reverse().toString();{'\n'}
              {'    '}<span className="text-[#B4BBF7]">return</span> clean.equals(reversed);{'\n'}
              {'}'}
            </code>
          </pre>
          <div className="grid divide-y divide-line bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-xs text-ink-muted">Test cases</p>
              <p className="tabular mt-1 text-xl font-semibold text-ink">3 / 5 passed</p>
              <p className="mt-1 text-xs text-danger">Fails on punctuation and spaces</p>
            </div>
            <div className="p-4">
              <p className="text-xs text-ai">AI suggestion</p>
              <p className="tabular mt-1 text-xl font-semibold text-ai">7 / 10</p>
              <p className="mt-1 text-xs text-ink-muted">Correct idea, O(n) extra space</p>
            </div>
          </div>
        </div>
      </div>
    </section>);

}