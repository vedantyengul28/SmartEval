import React, { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { XIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Render children only (no header/footer chrome) — used by the command palette. */
  bare?: boolean;
  align?: 'center' | 'top';
}

const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' };

export function Modal({ open, onClose, title, description, children, footer, size = 'sm', bare = false, align = 'center' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>('[data-autofocus], input, textarea, select, button:not([data-close])');
      target?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      window.clearTimeout(timer);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open &&
      <div className={cn('fixed inset-0 z-50 flex justify-center p-4', align === 'top' ? 'items-start pt-[12vh]' : 'items-center')}>
          <motion.div
          className="absolute inset-0 bg-navy-950/40"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          aria-hidden="true" />
        
          <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={bare ? undefined : titleId}
          aria-label={bare ? title : undefined}
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 4 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className={cn('relative w-full overflow-hidden rounded-xl border border-line bg-surface shadow-pop', widths[size])}>
          
            {bare ?
          children :

          <>
                <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5">
                  <div>
                    <h2 id={titleId} className="text-base font-semibold text-ink">
                      {title}
                    </h2>
                    {description && <p className="mt-1 text-sm leading-relaxed text-ink-muted">{description}</p>}
                  </div>
                  <button
                type="button"
                data-close
                onClick={onClose}
                aria-label="Close dialog"
                className="-mr-1 -mt-1 rounded-md p-1.5 text-ink-muted transition-colors hover:bg-subtle hover:text-ink">
                
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
                {children && <div className="px-5 py-3">{children}</div>}
                {footer && <div className="flex justify-end gap-2 border-t border-line bg-canvas/60 px-5 py-3">{footer}</div>}
              </>
          }
          </motion.div>
        </div>
      }
    </AnimatePresence>,
    document.body
  );
}