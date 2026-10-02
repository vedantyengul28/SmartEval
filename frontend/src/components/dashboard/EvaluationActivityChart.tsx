import React, { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO } from 'date-fns';
import { useAsync } from '../../hooks/useAsync';
import { dashboardApi } from '../../services/dashboardApi';
import type { ActivityPoint } from '../../types/operations';
import { chartColors } from '../../utils/chartColors';
import { cn } from '../../utils/cn';
import { ChartTooltip } from '../charts/ChartTooltip';
import { ErrorState } from '../ui/ErrorState';
import { Panel } from '../ui/Panel';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Skeleton } from '../ui/Skeleton';

type Range = '7' | '14' | '30';
type SeriesKey = keyof Omit<ActivityPoint, 'date'>;

const series: {key: SeriesKey;label: string;color: string;}[] = [
{ key: 'aiEvaluated', label: 'AI evaluated', color: chartColors.ai },
{ key: 'teacherReviewed', label: 'Teacher reviewed', color: chartColors.navy },
{ key: 'approved', label: 'Approved', color: chartColors.accent }];


export function EvaluationActivityChart() {
  const { data, loading, error, reload } = useAsync(() => dashboardApi.evaluationActivity());
  const [range, setRange] = useState<Range>('14');
  const [hidden, setHidden] = useState<SeriesKey[]>([]);

  const visible = useMemo(() => (data ?? []).slice(-Number(range)), [data, range]);
  const totals = useMemo(
    () => Object.fromEntries(series.map((s) => [s.key, visible.reduce((sum, p) => sum + p[s.key], 0)])) as Record<SeriesKey, number>,
    [visible]
  );

  const toggle = (key: SeriesKey) => setHidden((h) => h.includes(key) ? h.filter((k) => k !== key) : [...h, key]);

  return (
    <Panel
      title="Evaluation activity"
      description="How AI suggestions move through teacher review to approval"
      actions={
      <SegmentedControl
        label="Date range"
        value={range}
        onChange={setRange}
        options={[
        { value: '7', label: '7d' },
        { value: '14', label: '14d' },
        { value: '30', label: '30d' }]
        } />

      }>
      
      {error ?
      <ErrorState message={error} onRetry={() => void reload()} /> :

      <>
          <div className="mb-4 flex flex-wrap gap-2">
            {series.map((s) => {
            const off = hidden.includes(s.key);
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={!off}
                onClick={() => toggle(s.key)}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left transition-[border-color,opacity] duration-150',
                  off ? 'border-line opacity-50' : 'border-line hover:border-line-strong'
                )}>
                
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="text-xs text-ink-muted">{s.label}</span>
                  <span className="tabular text-sm font-semibold text-ink">{loading ? '—' : totals[s.key]}</span>
                </button>);

          })}
          </div>
          {loading ?
        <Skeleton className="h-64 w-full" /> :

        <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visible} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke={chartColors.grid} vertical={false} />
                  <XAxis
                dataKey="date"
                tickFormatter={(d: string) => format(parseISO(d), 'd MMM')}
                tick={{ fontSize: 11, fill: chartColors.axis }}
                axisLine={false}
                tickLine={false}
                minTickGap={24} />
              
                  <YAxis tick={{ fontSize: 11, fill: chartColors.axis }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip labelFormatter={(d) => format(parseISO(String(d)), 'EEE, d MMM')} />} cursor={{ stroke: chartColors.grid }} />
                  {series.map((s) =>
              hidden.includes(s.key) ? null :
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} animationDuration={300} />

              )}
                </LineChart>
              </ResponsiveContainer>
            </div>
        }
        </>
      }
    </Panel>);

}