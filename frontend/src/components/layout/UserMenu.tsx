import React, { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDownIcon, GraduationCapIcon, LogOutIcon, SettingsIcon, UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { useClickOutside } from '../../hooks/useClickOutside';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  if (!user) return null;
  const isTeacher = user.role === 'teacher';

  const signOut = () => {
    logout();
    toast.success('Signed out');
    navigate('/login');
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-subtle">
        
        <Avatar name={user.name} size="sm" />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-[140px] truncate text-[13px] font-medium text-ink">{user.name}</span>
          <span className="block text-[11px] text-ink-muted">{isTeacher ? 'Teacher' : `Student · ${user.rollNo}`}</span>
        </span>
        <ChevronDownIcon className="hidden h-3.5 w-3.5 text-ink-muted sm:block" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open &&
        <motion.div
          role="menu"
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          style={{ transformOrigin: 'top right' }}
          className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          
            <div className="border-b border-line px-4 py-3">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-ink-muted">{user.email}</p>
              <Badge tone={isTeacher ? 'navy' : 'accent'} className="mt-2" icon={isTeacher ? <UserIcon className="h-3 w-3" /> : <GraduationCapIcon className="h-3 w-3" />}>
                {isTeacher ? `${user.title ?? 'Teacher'} · ${user.department ?? ''}` : `${user.division} · ${user.program}`}
              </Badge>
            </div>
            <div className="p-1.5">
              <Link
              role="menuitem"
              to={isTeacher ? '/teacher/settings' : '/student/profile'}
              onClick={close}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-soft transition-colors hover:bg-subtle hover:text-ink">
              
                {isTeacher ? <SettingsIcon className="h-4 w-4" /> : <UserIcon className="h-4 w-4" />}
                {isTeacher ? 'Settings' : 'Profile'}
              </Link>
              <button
              role="menuitem"
              type="button"
              onClick={signOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-soft transition-colors hover:bg-danger-soft hover:text-danger">
              
                <LogOutIcon className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}