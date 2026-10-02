import React from 'react';

interface TooltipEntry {
  name?: string | number;
  value?: string | number;
  color?: string;
  dataKey?: string | number;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: TooltipEntry[];
  labelFormatter?: (label: string | number) => string;
  valueSuffix?: string;
}

/** Shared tooltip styling for every Recharts chart. */
export function ChartTooltip({ active, label, payload, labelFormatter, valueSuffix = '' }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] rounded-lg border border-line bg-surface px-3 py-2 shadow-pop">
      {label !== undefined && <p className="mb-1.5 text-xs font-medium text-ink">{labelFormatter ? labelFormatter(label) : label}</p>}
      <ul className="space-y-1">
        {payload.map((entry) =>
        <li key={String(entry.dataKey ?? entry.name)} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-ink-muted">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="tabular font-medium text-ink">
              {entry.value}
              {valueSuffix}
            </span>
          </li>
        )}
      </ul>
    </div>);

}