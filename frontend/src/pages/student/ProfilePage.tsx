import React, { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { Switch } from '../../components/ui/Switch';
import { useAuth } from '../../contexts/AuthContext';

export function ProfilePage() {
  const { user } = useAuth();
  const [resultAlerts, setResultAlerts] = useState(true);
  const [dueReminders, setDueReminders] = useState(true);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!current || next.length < 8) {
      setPwError('Enter your current password and a new one of at least 8 characters.');
      return;
    }
    setPwError(null);
    setSaving(true);
    await new Promise((r) => setTimeout(r, 600));
    setSaving(false);
    setCurrent('');
    setNext('');
    toast.success('Password updated (demo — not persisted)');
  };

  const details = [
  ['Roll number', user.rollNo],
  ['Division', user.division],
  ['Programme', user.program],
  ['Email', user.email]];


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
                <Button type="submit" variant="primary" loading={saving}>
                  Update password
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      </div>
    </>);

}