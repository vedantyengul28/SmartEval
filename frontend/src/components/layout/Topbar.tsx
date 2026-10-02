import React from 'react';
import { useLocation } from 'react-router-dom';
import { MenuIcon, SearchIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { resolvePageTitle } from '../../data/navigation';
import { USE_MOCKS } from '../../services/apiClient';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';
import { NotificationDropdown } from './NotificationDropdown';
import { UserMenu } from './UserMenu';

interface TopbarProps {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function Topbar({ onOpenMenu, onOpenSearch }: TopbarProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return null;
  const title = resolvePageTitle(pathname, user.role);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
      <Button size="icon" variant="ghost" className="-ml-1 lg:hidden" onClick={onOpenMenu} aria-label="Open navigation">
        <MenuIcon className="h-5 w-5" />
      </Button>
      <p className="truncate text-[15px] font-semibold text-ink">{title}</p>
      <Badge tone={user.role === 'teacher' ? 'navy' : 'accent'} className="hidden sm:inline-flex">
        {user.role === 'teacher' ? 'Teacher' : 'Student'}
      </Badge>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-sm text-ink-muted transition-colors duration-150 hover:border-line-strong md:flex">
          
          <SearchIcon className="h-4 w-4" aria-hidden="true" />
          <span className="flex-1 text-left">Search…</span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-px font-mono text-[11px] text-ink-muted">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <Button size="icon" variant="ghost" className="md:hidden" onClick={onOpenSearch} aria-label="Search">
          <SearchIcon className="h-[18px] w-[18px]" />
        </Button>
        {USE_MOCKS &&
        <Tooltip label="Running on local demo data" side="bottom">
            <span tabIndex={0} className="hidden rounded-md xl:inline-flex">
              <Badge tone="ai">Demo mode</Badge>
            </span>
          </Tooltip>
        }
        <NotificationDropdown role={user.role} />
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <UserMenu />
      </div>
    </header>);

}