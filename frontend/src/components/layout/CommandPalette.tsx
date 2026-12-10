import { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardListIcon, CornerDownLeftIcon, FileTextIcon, InboxIcon, LoaderCircleIcon, SearchIcon, SearchXIcon, UserIcon, type LucideIcon } from "lucide-react";
import { useDebounce } from "../../hooks/useDebounce";
import { navFor } from "../../data/navigation";
import { dashboardApi } from "../../services/dashboardApi";
import { SearchCategory } from "../../types/operations";
import { UserRole } from "../../types/user";
import { cn } from "../../utils/cn";
import { Modal } from "../ui/Modal";
interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: LucideIcon;
}
const categoryIcons: Record<SearchCategory, LucideIcon> = {
  Student: UserIcon,
  Assessment: ClipboardListIcon,
  Question: FileTextIcon,
  Submission: InboxIcon
};
interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
}
export function CommandPalette({
  open,
  onClose,
  role
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 180);
  const [results, setResults] = useState<PaletteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setActive(0);
    }
  }, [open]);
  useEffect(() => {
    if (!debounced.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    dashboardApi.search(debounced, role).then((found) => {
      if (cancelled) return;
      setResults(found.map((r) => ({
        id: `${r.category}-${r.id}`,
        group: `${r.category}s`,
        title: r.title,
        subtitle: r.subtitle,
        href: r.href,
        icon: categoryIcons[r.category]
      })));
      setActive(0);
    }).catch(() => !cancelled && setResults([])).finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, role]);
  const quickLinks = useMemo<PaletteItem[]>(() => navFor(role).flatMap((s) => s.items).map((i) => ({
    id: i.to,
    group: 'Jump to',
    title: i.label,
    href: i.to,
    icon: i.icon
  })), [role]);
  const items = query.trim() ? results : quickLinks;
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({
      block: 'nearest'
    });
  }, [active]);
  const go = (item: PaletteItem) => {
    onClose();
    navigate(item.href);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && items[active]) {
      e.preventDefault();
      go(items[active]);
    }
  };
  const groups = items.reduce<{
    name: string;
    entries: {
      item: PaletteItem;
      index: number;
    }[];
  }[]>((acc, item, index) => {
    const group = acc.find((g) => g.name === item.group);
    if (group) group.entries.push({
      item,
      index
    });else acc.push({
      name: item.group,
      entries: [{
        item,
        index
      }]
    });
    return acc;
  }, []);
  return <Modal open={open} onClose={onClose} title="Search SmartEval" bare size="lg" align="top">
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          {loading ? <LoaderCircleIcon className="h-4 w-4 animate-spin text-ink-muted" aria-hidden="true" /> : <SearchIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" />}
          <input data-autofocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={role === 'teacher' ? 'Search students, assessments, questions, submissions…' : 'Search your assessments and results…'} aria-label="Search" role="combobox" aria-expanded="true" aria-controls="command-results" aria-activedescendant={items[active] ? `cmd-${items[active].id}` : undefined} className="h-14 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none" />
          <kbd className="rounded border border-line px-1.5 py-px font-mono text-[11px] text-ink-muted">Esc</kbd>
        </div>

        <div ref={listRef} id="command-results" role="listbox" className="max-h-[380px] overflow-y-auto p-2">
          {query.trim() && !loading && debounced === query && results.length === 0 ? <div className="flex flex-col items-center py-10 text-center">
              <SearchXIcon className="h-5 w-5 text-ink-muted" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">No matches for “{query}”</p>
              <p className="mt-0.5 text-xs text-ink-muted">Try a student name, roll number or assessment title.</p>
            </div> : groups.map((group) => <div key={group.name} className="mb-1">
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-ink-muted">{group.name}</p>
                {group.entries.map(({
            item,
            index
          }) => <button key={item.id} id={`cmd-${item.id}`} type="button" role="option" aria-selected={index === active} data-index={index} onMouseMove={() => setActive(index)} onClick={() => go(item)} className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left', index === active ? 'bg-subtle' : '')}>
                    <item.icon className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] text-ink">{item.title}</span>
                      {item.subtitle && <span className="block truncate text-xs text-ink-muted">{item.subtitle}</span>}
                    </span>
                    {index === active && <CornerDownLeftIcon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />}
                  </button>)}
              </div>)}
        </div>

        <div className="flex items-center gap-4 border-t border-line bg-canvas px-4 py-2 text-[11px] text-ink-muted">
          <span><kbd className="font-mono">↑↓</kbd> navigate</span>
          <span><kbd className="font-mono">↵</kbd> open</span>
          <span><kbd className="font-mono">esc</kbd> close</span>
        </div>
      </div>
    </Modal>;
}