import React, { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { XIcon } from 'lucide-react';
import { CommandPalette } from '../components/layout/CommandPalette';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { useAuth } from '../contexts/AuthContext';
import { useHotkey } from '../hooks/useHotkey';

/** Persistent shell for signed-in users: sidebar + top bar + routed page. */
export function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  useHotkey('k', openSearch);

  useEffect(() => {
    setMobileNavOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="sr-only z-[60] rounded-md bg-surface px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block">
        <Sidebar role={user.role} />
      </aside>

      <AnimatePresence>
        {mobileNavOpen &&
        <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
            className="absolute inset-0 bg-navy-950/50"
            onClick={() => setMobileNavOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true" />
          
            <motion.aside
            className="absolute inset-y-0 left-0 w-64 shadow-pop"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            aria-label="Navigation">
            
              <Sidebar role={user.role} onNavigate={() => setMobileNavOpen(false)} />
              <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-md p-1.5 text-navy-300 hover:bg-white/10 hover:text-white">
              
                <XIcon className="h-5 w-5" />
              </button>
            </motion.aside>
          </div>
        }
      </AnimatePresence>

      <div className="lg:pl-60">
        <Topbar onOpenMenu={() => setMobileNavOpen(true)} onOpenSearch={openSearch} />
        <main id="main" className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto max-w-[1400px]">
            
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} role={user.role} />
    </div>);

}