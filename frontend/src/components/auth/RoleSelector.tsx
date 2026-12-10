import { GraduationCapIcon, ScanSearchIcon, ShieldCheckIcon, UserCheckIcon } from 'lucide-react';
import type { UserRole } from '../../types/user';
import { cn } from '../../utils/cn';

const ALL_ROLES: {value: UserRole;label: string;hint: string;icon: typeof UserCheckIcon;}[] = [
{ value: 'teacher', label: 'Teacher', hint: 'Evaluate & approve', icon: UserCheckIcon },
{ value: 'student', label: 'Student', hint: 'Submit & view results', icon: GraduationCapIcon },
{ value: 'staff', label: 'Non-Teaching Staff', hint: 'Upload & process sheets', icon: ScanSearchIcon },
{ value: 'admin', label: 'Administrator', hint: 'Manage the platform', icon: ShieldCheckIcon }];


interface RoleSelectorProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
  /** Restrict the selectable roles (e.g. registration excludes `admin`). */
  roles?: UserRole[];
}

export function RoleSelector({ value, onChange, roles }: RoleSelectorProps) {
  const options = roles ? ALL_ROLES.filter((r) => roles.includes(r.value)) : ALL_ROLES;
  return (
    <div role="radiogroup" aria-label="Sign in as" className="grid grid-cols-2 gap-2">
      {options.map((role) => {
        const selected = role.value === value;
        return (
          <button
            key={role.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(role.value)}
            className={cn(
              'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow] duration-150',
              selected ? 'border-navy-900 bg-surface shadow-card ring-1 ring-navy-900' : 'border-line bg-canvas hover:border-line-strong'
            )}>
            
            <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md', selected ? 'bg-navy-900 text-white' : 'bg-subtle text-ink-muted')}>
              <role.icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-ink">{role.label}</span>
              <span className="block truncate text-[11px] text-ink-muted">{role.hint}</span>
            </span>
          </button>);

      })}
    </div>);

}
