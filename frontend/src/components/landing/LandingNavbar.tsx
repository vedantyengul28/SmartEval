import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MenuIcon, XIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { buttonStyles } from '../ui/Button';
import { Logo } from '../ui/Logo';

const links = [
{ label: 'How it works', href: '#how' },
{ label: 'Evaluation types', href: '#types' },
{ label: 'Bulk processing', href: '#bulk' },
{ label: 'Features', href: '#features' }];


export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={cn('sticky top-0 z-40 bg-canvas transition-[border-color] duration-200', scrolled ? 'border-b border-line' : 'border-b border-transparent')}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5 sm:px-8" aria-label="Primary">
        <Link to="/" aria-label="SmartEval home">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-6 md:flex">
          {links.map((l) =>
          <li key={l.href}>
              <a href={l.href} className="text-sm text-ink-soft transition-colors hover:text-ink">
                {l.label}
              </a>
            </li>
          )}
        </ul>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Link to="/login" className={buttonStyles({ variant: 'ghost' })}>
            Sign in
          </Link>
          <Link to="/register" className={buttonStyles({ variant: 'primary' })}>
            Get Started
          </Link>
        </div>
        <button
          type="button"
          className="ml-auto rounded-md p-2 text-ink md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}>
          
          {open ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </nav>
      <AnimatePresence>
        {open &&
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="overflow-hidden border-b border-line bg-canvas md:hidden">
          
            <div className="space-y-1 px-5 pb-5">
              {links.map((l) =>
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-2 py-2 text-sm text-ink-soft hover:bg-subtle">
                  {l.label}
                </a>
            )}
              <div className="flex gap-2 pt-3">
                <Link to="/login" className={buttonStyles({ variant: 'secondary', className: 'flex-1' })}>
                  Sign in
                </Link>
                <Link to="/register" className={buttonStyles({ variant: 'primary', className: 'flex-1' })}>
                  Get Started
                </Link>
              </div>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </header>);

}