import React, { useState } from 'react';
import { LockIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { Switch } from '../../components/ui/Switch';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL, USE_MOCKS } from '../../services/apiClient';

const services = [
{ name: 'Express REST API', detail: 'Auth, assessments, submissions, results', path: API_BASE_URL },
{ name: 'FastAPI AI service', detail: 'TrOCR handwriting OCR · SBERT semantic scoring', path: 'via Express /ai' },
{ name: 'Judge0', detail: 'Sandboxed code execution for programming answers', path: 'via Express /code' }];


export function SettingsPage() {
  const { user } = useAuth();
  const [aiThreshold, setAiThreshold] = useState(75);
  const [ocrThreshold, setOcrThreshold] = useState(80);
  const [notifyReview, setNotifyReview] = useState(true);
  const [notifyBulk, setNotifyBulk] = useState(true);
  const [notifyFailures, setNotifyFailures] = useState(true);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 600));
    setSaving(false);
    toast.success('Settings saved for this session');
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Evaluation thresholds, notifications and backend connections."
        actions={
        <Button variant="primary" onClick={() => void save()} loading={saving}>
            Save changes
          </Button>
        } />
      
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Evaluation thresholds" description="Below these values, work is flagged for closer review.">
            <div className="space-y-6">
              {[
              { id: 'ai-threshold', label: 'Low AI confidence', value: aiThreshold, set: setAiThreshold, hint: 'Suggestions below this confidence are surfaced first in your queue.' },
              { id: 'ocr-threshold', label: 'Minimum OCR confidence', value: ocrThreshold, set: setOcrThreshold, hint: 'Pages below this are sent to manual review instead of evaluation.' }].
              map((s) =>
              <div key={s.id}>
                  <div className="flex items-center justify-between">
                    <label htmlFor={s.id} className="text-sm font-medium text-ink">
                      {s.label}
                    </label>
                    <span className="tabular text-sm font-semibold text-ink">{s.value}%</span>
                  </div>
                  <input id={s.id} type="range" min={50} max={95} step={5} value={s.value} onChange={(e) => s.set(Number(e.target.value))} className="mt-2 w-full accent-accent" />
                  <p className="mt-1 text-[13px] text-ink-muted">{s.hint}</p>
                </div>
              )}
              <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas px-4 py-3">
                <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-ink">Teacher approval is always required</p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">AI marks are suggestions. No result reaches a student until a teacher approves it — this cannot be turned off.</p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="Notifications">
            <div className="space-y-5">
              <Switch id="n-review" checked={notifyReview} onChange={setNotifyReview} label="Submissions need review" description="When AI evaluations finish and await your decision." />
              <Switch id="n-bulk" checked={notifyBulk} onChange={setNotifyBulk} label="Bulk processing updates" description="When a class PDF finishes processing." />
              <Switch id="n-fail" checked={notifyFailures} onChange={setNotifyFailures} label="Processing failures" description="OCR failures and unidentified sheets." />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Profile">
            <div className="space-y-4">
              <Field label="Name" htmlFor="s-name">
                <Input id="s-name" defaultValue={user?.name} />
              </Field>
              <Field label="Email" htmlFor="s-email">
                <Input id="s-email" defaultValue={user?.email} readOnly />
              </Field>
              <Field label="Department" htmlFor="s-dept">
                <Input id="s-dept" defaultValue={user?.department} />
              </Field>
            </div>
          </Panel>
          <Panel title="Backend connection" actions={<Badge tone={USE_MOCKS ? 'ai' : 'success'}>{USE_MOCKS ? 'Demo data' : 'Live API'}</Badge>}>
            <ul className="space-y-4">
              {services.map((s) =>
              <li key={s.name}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{s.name}</p>
                    <span className={USE_MOCKS ? 'text-[11px] text-ink-muted' : 'text-[11px] font-medium text-success'}>{USE_MOCKS ? 'Not connected' : 'Configured'}</span>
                  </div>
                  <p className="text-[13px] text-ink-muted">{s.detail}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{s.path}</p>
                </li>
              )}
            </ul>
            <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
              Set <code className="font-mono">VITE_API_BASE_URL</code> and <code className="font-mono">VITE_USE_MOCKS=false</code> in <code className="font-mono">.env</code> to connect.
            </p>
          </Panel>
        </div>
      </div>
    </>);

}