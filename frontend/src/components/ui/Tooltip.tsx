import React, { cloneElement, useId, useRef, useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../../utils/cn';

interface TooltipProps {
  label: string;
  children: ReactElement;
  side?: 'top' | 'bottom';
}

export function Tooltip({ label, children, side = 'top' }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const timer = useRef<number>();

  const show = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), 300);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span className="relative inline-flex" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {cloneElement(children, { 'aria-describedby': open ? id : undefined })}
      <span
        className={cn(
          'pointer-events-none absolute left-1/2 z-50 -translate-x-1/2',
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
        )}>
        
        <AnimatePresence>
          {open &&
          <motion.span
            role="tooltip"
            id={id}
            initial={{ opacity: 0, y: side === 'top' ? 3 : -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            className="block whitespace-nowrap rounded-md bg-navy-900 px-2 py-1 text-xs font-medium text-white shadow-pop">
            
              {label}
            </motion.span>
          }
        </AnimatePresence>
      </span>
    </span>);

}