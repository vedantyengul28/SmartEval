import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AnalyticsData } from '../../types/operations';
import { chartColors } from '../../utils/chartColors';
import { ChartTooltip } from '../charts/ChartTooltip';

const axis = { fontSize: 11, fill: chartColors.axis };

export function AverageScoreChart({ data }: {data: AnalyticsData['averageScores'];}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} barGap={4}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="assessment" tick={axis} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={axis} axisLine={false} tickLine={false} unit="%" />
          <Tooltip content={<ChartTooltip valueSuffix="%" />} cursor={{ fill: 'rgba(15,27,45,0.04)' }} />
          <Bar dataKey="average" name="Class average" fill={chartColors.navy} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={300} />
          <Bar dataKey="highest" name="Highest" fill={chartColors.muted} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={300} />
        </BarChart>
      </ResponsiveContainer>
    </div>);

}

export function AdjustmentChart({ data }: {data: AnalyticsData['adjustments'];}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="delta" tick={axis} axisLine={false} tickLine={false} />
          <YAxis tick={axis} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip labelFormatter={(l) => l === '0' ? 'Accepted unchanged' : `Teacher changed by ${l}`} />} cursor={{ fill: 'rgba(15,27,45,0.04)' }} />
          <Bar dataKey="count" name="Evaluations" radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={300}>
            {data.map((d) =>
            <Cell key={d.delta} fill={d.delta === '0' ? chartColors.ai : d.delta.startsWith('+') ? chartColors.accent : chartColors.warning} />
            )}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>);

}

export function QuestionPerformanceChart({ data }: {data: AnalyticsData['questionPerformance'];}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={chartColors.grid} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tick={axis} axisLine={false} tickLine={false} unit="%" />
          <YAxis type="category" dataKey="label" tick={axis} axisLine={false} tickLine={false} width={64} />
          <Tooltip
            content={({ active, payload }) => {
              const item = payload?.[0]?.payload as AnalyticsData['questionPerformance'][number] | undefined;
              return item ? <ChartTooltip active={active} label={`${item.label} · ${item.question}`} payload={[{ name: 'Average', value: item.average, color: item.average < 70 ? chartColors.warning : chartColors.accent }]} valueSuffix="%" /> : null;
            }}
            cursor={{ fill: 'rgba(15,27,45,0.04)' }} />
          
          <Bar dataKey="average" name="Average" radius={[0, 4, 4, 0]} maxBarSize={18} animationDuration={300}>
            {data.map((d) =>
            <Cell key={d.label} fill={d.average < 70 ? chartColors.warning : chartColors.accent} />
            )}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>);

}

const statusColors: Record<string, string> = {
  Published: chartColors.navy,
  Approved: chartColors.success,
  'AI Evaluated': chartColors.ai,
  'Needs Review': chartColors.warning,
  Processing: chartColors.info,
  Failed: chartColors.danger
};

export function StatusDonut({ data }: {data: AnalyticsData['statusDistribution'];}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[180px_1fr]">
      <div className="relative h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="status" innerRadius={56} outerRadius={80} paddingAngle={1.5} stroke="none" animationDuration={300}>
              {data.map((d) =>
              <Cell key={d.status} fill={statusColors[d.status] ?? chartColors.muted} />
              )}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-2xl font-semibold text-ink">{total}</span>
          <span className="text-[11px] text-ink-muted">answers</span>
        </div>
      </div>
      <ul className="space-y-2">
        {data.map((d) =>
        <li key={d.status} className="flex items-center justify-between text-[13px]">
            <span className="flex items-center gap-2 text-ink-soft">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: statusColors[d.status] }} />
              {d.status}
            </span>
            <span className="tabular font-medium text-ink">
              {d.value} <span className="text-xs font-normal text-ink-muted">({Math.round(d.value / total * 100)}%)</span>
            </span>
          </li>
        )}
      </ul>
    </div>);

}

export function CompletionChart({ data }: {data: AnalyticsData['completion'];}) {
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={chartColors.grid} horizontal={false} />
          <XAxis type="number" tick={axis} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="assessment" tick={axis} axisLine={false} tickLine={false} width={64} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(15,27,45,0.04)' }} />
          <Bar dataKey="submitted" name="Submitted" stackId="a" fill={chartColors.accent} maxBarSize={18} animationDuration={300} />
          <Bar dataKey="pending" name="Not submitted" stackId="a" fill={chartColors.grid} radius={[0, 4, 4, 0]} maxBarSize={18} animationDuration={300} />
        </BarChart>
      </ResponsiveContainer>
    </div>);

}

export function MissingConceptsList({ data }: {data: AnalyticsData['missingConcepts'];}) {
  return (
    <ol className="space-y-4">
      {data.map((d, i) => {
        const pct = Math.round(d.count / d.total * 100);
        return (
          <li key={d.concept}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] font-medium text-ink">
                <span className="tabular mr-2 text-ink-muted">{i + 1}</span>
                {d.concept}
              </p>
              <span className="tabular shrink-0 text-xs text-ink-muted">
                <strong className="font-semibold text-ink">{pct}%</strong> of {d.total}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
              <div className="h-full rounded-full bg-danger/70" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">{d.question}</p>
          </li>);

      })}
    </ol>);

}