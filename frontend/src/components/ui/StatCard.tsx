import React from "react";
import { Link } from "react-router-dom";
import { TrendingUpIcon, BoxIcon } from "lucide-react";
import { useCountUp } from "../../hooks/useCountUp";
import { cn } from "../../utils/cn";
interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
  trend?: string;
  trendTone?: 'positive' | 'attention' | 'neutral';
  icon?: BoxIcon;
  href?: string;
  className?: string;
}
const trendTones = {
  positive: 'text-success',
  attention: 'text-warning',
  neutral: 'text-ink-muted'
};

/** Compact metric for use inside a divided stat strip. */
export function StatCard({
  label,
  value,
  suffix,
  decimals = 0,
  trend,
  trendTone = 'neutral',
  icon: Icon,
  href,
  className
}: StatCardProps) {
  const animated = useCountUp(value);
  const content = <>
      <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="tabular text-2xl font-semibold tracking-tight text-ink">
          {animated.toFixed(decimals)}
          {suffix}
        </span>
        {trend && <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium', trendTones[trendTone])}>
            {trendTone !== 'neutral' && <TrendingUpIcon className="h-3 w-3" aria-hidden="true" />}
            {trend}
          </span>}
      </div>
    </>;
  const classes = cn('block px-5 py-4', className);
  return href ? <Link to={href} className={cn(classes, 'transition-colors duration-150 hover:bg-canvas')}>
      {content}
    </Link> : <div className={classes}>{content}</div>;
}