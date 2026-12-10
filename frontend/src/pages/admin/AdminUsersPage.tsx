import { useState } from 'react';
import { PlusIcon, UserXIcon, UsersIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Field, Input, Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { adminApi, type AdminUser } from '../../services/adminApi';
import type { UserRole } from '../../types/user';
import { cn } from '../../utils/cn';

const ROLES: UserRole[] = ['teacher', 'student', 'staff', 'admin'];

interface FormState {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  rollNo: string;
  program: string;
  division: string;
  title: string;
  department: string;
}

const emptyForm: FormState = {
  name: '', email: '', password: '', role: 'student',
  rollNo: '', program: '', division: '', title: '', department: '',
};

export function AdminUsersPage() {
  const [filter, setFilter] = useState<UserRole | 'All'>('All');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const { data, loading, error, reload } = useAsync(() => adminApi.users(filter, debounced), [filter, debounced]);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [deactivating, setDeactivating] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setForm(emptyForm);
    setEditing(null);
    setCreating(true);
  };

  const openEdit = (user: AdminUser) => {
    setForm({ ...emptyForm, name: user.name, email: user.email, role: user.role, title: user.title ?? '', department: user.department ?? '', rollNo: user.rollNo ?? '', program: user.program ?? '', division: user.division ?? '' });
    setEditing(user);
    setCreating(false);
  };

  const close = () => {
    setCreating(false);
    setEditing(null);
  };

  const submit = async () => {
    if (form.name.trim().length < 2) return toast.error('Enter a full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast.error('Enter a valid email.');
    setSaving(true);
    try {
      if (editing) {
        const updated = await adminApi.updateUser(editing.id, {
          name: form.name.trim(), role: form.role, title: form.title, department: form.department,
        });
        toast.success('Account updated', { description: updated.email });
      } else {
        if (form.password.length < 8) { setSaving(false); return toast.error('Password must be at least 8 characters.'); }
        const created = await adminApi.createUser({
          name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role,
          rollNo: form.rollNo, program: form.program, division: form.division, title: form.title, department: form.department,
        });
        toast.success('Account created', { description: created.email });
      }
      close();
      await reload();
    } catch (err) {
      toast.error('Could not save account', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    if (!deactivating) return;
    setSaving(true);
    try {
      await adminApi.deactivateUser(deactivating.id);
      toast.success('Account deactivated', { description: deactivating.email });
      setDeactivating(null);
      await reload();
    } catch (err) {
      toast.error('Could not deactivate', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<AdminUser>[] = [
  {
    key: 'name',
    header: 'Account',
    sortValue: (u) => u.name,
    render: (u) =>
    <div className="flex items-center gap-2.5">
          <Avatar name={u.name} size="sm" />
          <div>
            <p className="font-medium text-ink">{u.name}</p>
            <p className="text-xs text-ink-muted">{u.email}</p>
          </div>
        </div>

  },
  { key: 'role', header: 'Role', sortValue: (u) => u.role, render: (u) => <Badge tone="navy" className="capitalize">{u.role}</Badge> },
  { key: 'id', header: 'Roll / Title', render: (u) => <span className="text-xs text-ink-muted">{u.rollNo ?? u.title ?? '—'}</span> },
  { key: 'dept', header: 'Department', render: (u) => <span className="text-xs text-ink-muted">{u.department ?? u.division ?? '—'}</span> },
  { key: 'state', header: 'Status', render: (u) => <Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge> },
  {
    key: 'actions',
    header: '',
    align: 'right',
    render: (u) =>
    <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>Edit</Button>
          {u.isActive && <Button size="sm" variant="ghost" onClick={() => setDeactivating(u)} leftIcon={<UserXIcon className="h-3.5 w-3.5" />}>Deactivate</Button>}
        </div>

  }];


  return (
    <>
      <PageHeader
        title="Users"
        description="Create and manage teacher, student, non-teaching staff and administrator accounts."
        actions={<Button variant="primary" onClick={openCreate} leftIcon={<PlusIcon className="h-4 w-4" />}>Add account</Button>} />
      

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by name or email" className="sm:w-72" label="Search users" />
        <SegmentedControl
          label="Filter by role"
          value={filter}
          onChange={(v) => setFilter(v)}
          options={[{ value: 'All', label: 'All' }, ...ROLES.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }))]} />
        
      </div>

      {loading && <LoadingState rows={8} label="Loading accounts" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable
        caption="Platform accounts"
        columns={columns}
        rows={data}
        rowKey={(u) => u.id}
        pageSize={12}
        empty={<EmptyState icon={UsersIcon} title="No accounts found" description="Adjust the filters or add a new account." />} />

      }

      <Modal
        open={creating || !!editing}
        onClose={() => (saving ? undefined : close())}
        title={editing ? 'Edit account' : 'Add account'}
        description={editing ? editing.email : 'Provision a new account. Students get a roll number automatically.'}
        size="md"
        footer={
        <>
            <Button variant="ghost" onClick={close} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()} loading={saving} data-autofocus>
              {editing ? 'Save changes' : 'Create account'}
            </Button>
          </>
        }>
        
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="admin-name" required>
              <Input id="admin-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="admin-email" required>
              <Input id="admin-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!editing} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" htmlFor="admin-role" required>
              <Select id="admin-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
                {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
              </Select>
            </Field>
            {!editing &&
            <Field label="Temporary password" htmlFor="admin-password" required hint="At least 8 characters.">
                <Input id="admin-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </Field>
            }
          </div>

          {form.role === 'student' ?
          <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Roll number" htmlFor="admin-roll">
                <Input id="admin-roll" value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} placeholder="220112" />
              </Field>
              <Field label="Program" htmlFor="admin-program">
                <Input id="admin-program" value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} placeholder="B.E. Computer Engineering" />
              </Field>
              <Field label="Division" htmlFor="admin-division">
                <Input id="admin-division" value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })} placeholder="TE-A" />
              </Field>
            </div> :

          <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" htmlFor="admin-title">
                <Input id="admin-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Associate Professor" />
              </Field>
              <Field label="Department" htmlFor="admin-dept">
                <Input id="admin-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Computer Engineering" />
              </Field>
            </div>
          }

          <p className={cn('rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink-muted')}>
            Accounts created here are active and approved immediately.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deactivating}
        title="Deactivate account"
        description={deactivating ? `${deactivating.name} will no longer be able to sign in. Their data is preserved.` : ''}
        confirmLabel="Deactivate"
        tone="danger"
        loading={saving}
        onConfirm={() => void deactivate()}
        onClose={() => setDeactivating(null)} />
      
    </>);

}
