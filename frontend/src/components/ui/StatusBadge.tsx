import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AwardIcon, CalendarClockIcon, CheckCheckIcon, CircleCheckIcon, CircleDotIcon, CircleXIcon, ClockIcon, EyeIcon, HourglassIcon, InboxIcon, LoaderCircleIcon, PencilLineIcon, ScanSearchIcon, SendIcon, TriangleAlertIcon, BoxIcon } from "lucide-react";
import { Badge, BadgeTone } from "./Badge";
const config: Record<string, {
  tone: BadgeTone;
  icon: BoxIcon;
  spin?: boolean;
}> = {
  // Evaluation lifecycle
  Submitted: {
    tone: 'neutral',
    icon: InboxIcon
  },
  Processing: {
    tone: 'info',
    icon: LoaderCircleIcon,
    spin: true
  },
  'AI Evaluated': {
    tone: 'ai',
    icon: ScanSearchIcon
  },
  'Needs Review': {
    tone: 'warning',
    icon: EyeIcon
  },
  Approved: {
    tone: 'success',
    icon: CircleCheckIcon
  },
  Published: {
    tone: 'navy',
    icon: SendIcon
  },
  Failed: {
    tone: 'danger',
    icon: CircleXIcon
  },
  // Assessment lifecycle
  Draft: {
    tone: 'neutral',
    icon: PencilLineIcon
  },
  Active: {
    tone: 'accent',
    icon: CircleDotIcon
  },
  Completed: {
    tone: 'success',
    icon: CheckCheckIcon
  },
  // Bulk processing
  'Manual Review': {
    tone: 'warning',
    icon: TriangleAlertIcon
  },
  // Student-facing
  Upcoming: {
    tone: 'neutral',
    icon: CalendarClockIcon
  },
  'In Progress': {
    tone: 'info',
    icon: ClockIcon
  },
  Evaluating: {
    tone: 'ai',
    icon: HourglassIcon
  },
  'Result Published': {
    tone: 'success',
    icon: AwardIcon
  }
};
interface StatusBadgeProps {
  status: string;
  className?: string;
}

/** Status pill with an icon. Animates when the status value changes. */
export function StatusBadge({
  status,
  className
}: StatusBadgeProps) {
  const entry = config[status] ?? {
    tone: 'neutral' as BadgeTone,
    icon: CircleDotIcon
  };
  const Icon = entry.icon;
  return <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={status} initial={{
      opacity: 0,
      scale: 0.96
    }} animate={{
      opacity: 1,
      scale: 1
    }} exit={{
      opacity: 0,
      scale: 0.96
    }} transition={{
      duration: 0.18,
      ease: [0.23, 1, 0.32, 1]
    }} className="inline-flex">
        <Badge tone={entry.tone} className={className} icon={<Icon className={entry.spin ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden="true" />}>
          {status}
        </Badge>
      </motion.span>
    </AnimatePresence>;
}