import React, { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { Switch } from '../../components/ui/Switch';
import { useAuth } from '../../contexts/AuthContext';
import { type PasswordChange, type ProfileUpdate, studentApi } from '../../services/studentApi';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [resultAlerts, setResultAlerts] = useState(true);
  const [dueReminders, setDueReminders] = useState(true);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editProgram, setEditProgram] = useState('');
  const [editDivision, setEditDivision] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  if (!user) return null;

  const startEdit = () => {
    if (!user) return;
    setEditName(user.name);
    setEditEmail(user.email);
    setEditProgram(user.program ?? '');
    setEditDivision(user.division ?? '');
    setEditing(true);
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setEditSaving(true);
    try {
      const patch: ProfileUpdate = {};
      if (editName.trim() && editName !== user!.name) patch.name = editName.trim();
      if (editEmail.trim() && editEmail !== user!.email) patch.email = editEmail.trim();
      if (editProgram.trim() && editProgram !== (user!.program ?? '')) patch.program = editProgram.trim();
      if (editDivision.trim() && editDivision !== (user!.division ?? '')) patch.division = editDivision.trim();
      if (Object.keys(patch).length === 0) {
        setEditing(false);
        return;
      }
      const updated = await studentApi.updateProfile(patch);
      await refreshUser(updated);
      toast.success('Profile updated.');
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setEditSaving(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!current || next.length < 8) {
      setPwError('Enter your current password and a new one of at least 8 characters.');
      return;
    }
    setPwError(null);
    setPwSaving(true);
    try {
      const payload: PasswordChange = { currentPassword: current, newPassword: next };
      await studentApi.changePassword(payload);
      toast.success('Password updated.');
      setCurrent('');
      setNext('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const details = [
  ['Roll number', user.rollNo],
  ['Division', user.division],
  ['Programme', user.program],
    ['Email', user.email],
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="h-fit">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="lg" />
            <div>
              <p className="text-lg font-semibold text-ink">{user.name}</p>
              <p className="text-sm text-ink-muted">Student</p>
            </div>
          </div>
          <dl className="mt-6 space-y-3 border-t border-line pt-4">
            {details.map(([k, v]) =>
            <div key={k} className="flex justify-between gap-4 text-sm">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="truncate text-right font-medium text-ink">{v}</dd>
              </div>
            )}
          </dl>
        </Panel>
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Personal details" actions={
            !editing ?
              <Button variant="secondary" size="sm" onClick={startEdit}>Edit</Button> :
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={editSaving}>Cancel</Button>
          }>
            {!editing ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-muted">Name</dt>
                  <dd className="mt-1 font-medium text-ink">{user.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Email</dt>
                  <dd className="mt-1 font-medium text-ink">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Programme</dt>
                  <dd className="mt-1 font-medium text-ink">{user.program ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Division</dt>
                  <dd className="mt-1 font-medium text-ink">{user.division ?? '—'}</dd>
                </div>
              </dl>
            ) : (
              <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" htmlFor="p-name">
                  <Input id="p-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                </Field>
                <Field label="Email" htmlFor="p-email">
                  <Input id="p-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                </Field>
                <Field label="Programme" htmlFor="p-program">
                  <Input id="p-program" value={editProgram} onChange={(e) => setEditProgram(e.target.value)} />
                </Field>
                <Field label="Division" htmlFor="p-division">
                  <Input id="p-division" value={editDivision} onChange={(e) => setEditDivision(e.target.value)} />
                </Field>
                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary" loading={editSaving}>Save changes</Button>
                </div>
              </form>
            )}
          </Panel>
          <Panel title="Notifications">
            <div className="space-y-5">
              <Switch id="p-results" checked={resultAlerts} onChange={setResultAlerts} label="Result published" description="When a teacher approves and publishes your result." />
              <Switch id="p-due" checked={dueReminders} onChange={setDueReminders} label="Due-date reminders" description="A day before an open assessment closes." />
            </div>
          </Panel>
          <Panel title="Change password">
            <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2" noValidate>
              <Field label="Current password" htmlFor="pw-current">
                <Input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
              </Field>
              <Field label="New password" htmlFor="pw-new" error={pwError}>
                <Input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" invalid={!!pwError} />
              </Field>
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary" loading={pwSaving}>
                  Update password
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      </div>
    </>);
}
