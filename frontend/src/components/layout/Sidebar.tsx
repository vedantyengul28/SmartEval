import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { DatabaseIcon } from 'lucide-react';
import { navFor } from '../../data/navigation';
import { USE_MOCKS } from '../../services/apiClient';
import type { UserRole } from '../../types/user';
import { cn } from '../../utils/cn';
import { Logo } from '../ui/Logo';

interface SidebarProps {
  role: UserRole;
  onNavigate?: () => void;
}

export function Sidebar({ role, onNavigate }: SidebarProps) {
  const sections = navFor(role);
  return (
    <div className="flex h-full flex-col bg-navy-900">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Link to={`/${role}/dashboard`} onClick={onNavigate} aria-label="SmartEval home">
          <Logo inverted />
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        {sections.map((section) =>
        <div key={section.label} className="mt-5 first:mt-1">
            <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-navy-400">{section.label}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) =>
            <li key={item.to}>
                  <NavLink
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                cn(
                  'relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors duration-150',
                  isActive ? 'bg-white/[0.08] text-white' : 'text-navy-300 hover:bg-white/[0.04] hover:text-white'
                )
                }>
                
                    {({ isActive }) =>
                <>
                        {isActive &&
                  <motion.span
                    layoutId={`sidebar-active-${role}`}
                    className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-[#4FD1AE]"
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} />

                  }
                        <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge !== undefined &&
                  <span className="tabular rounded-md bg-white/10 px-1.5 py-px text-[11px] font-semibold text-white">{item.badge}</span>
                  }
                      </>
                }
                  </NavLink>
                </li>
            )}
            </ul>
          </div>
        )}
      </nav>

      {USE_MOCKS &&
      <div className="m-3 rounded-lg border border-white/10 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-white">
            <DatabaseIcon className="h-3.5 w-3.5 text-[#4FD1AE]" aria-hidden="true" />
            Demo data
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-navy-300">Changes last for this session only — no server is connected.</p>
        </div>
      }
    </div>);

}