import React from 'react';
import type { RubricScore } from '../../types/evaluation';
import { formatMarks } from '../../utils/format';

export function RubricBreakdown({ rubric }: {rubric: RubricScore[];}) {
  return (
    <div className="overflow-hidden rounded-lg border border-ai/15 bg-surface">
      <table className="w-full text-[13px]">
        <caption className="sr-only">AI rubric breakdown</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-muted">
            <th scope="col" className="px-3 py-2 font-medium">Concept</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Score</th>
            <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Comment</th>
          </tr>
        </thead>
        <tbody>
          {rubric.map((r) => {
            const pct = r.maxMarks === 0 ? 0 : r.score / r.maxMarks * 100;
            return (
              <tr key={r.criterionId} className="border-b border-line align-top last:border-0">
                <td className="px-3 py-2.5">
                  <p className="font-medium text-ink">{r.criteria}</p>
                  <p className="mt-0.5 text-xs text-ink-muted sm:hidden">{r.comment}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right">
                  <span className="tabular font-semibold text-ink">{formatMarks(r.score)}</span>
                  <span className="tabular text-ink-muted"> / {formatMarks(r.maxMarks)}</span>
                  <div className="ml-auto mt-1.5 h-1 w-14 overflow-hidden rounded-full bg-subtle">
                    <div className={pct >= 75 ? 'h-full bg-success' : pct >= 40 ? 'h-full bg-warning' : 'h-full bg-danger'} style={{ width: `${pct}%` }} />
                  </div>
                </td>
                <td className="hidden px-3 py-2.5 text-ink-soft sm:table-cell">{r.comment}</td>
              </tr>);

          })}
        </tbody>
      </table>
    </div>);

}