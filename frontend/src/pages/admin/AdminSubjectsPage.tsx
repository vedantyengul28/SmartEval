import { useState } from 'react';
import { BookOpenIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Field, Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAsync } from '../../hooks/useAsync';
import { adminApi, type Subject } from '../../services/adminApi';

interface FormState { name: string; code: string; department: string; }
const emptyForm: FormState = { name: '', code: '', department: '' };

export function AdminSubjectsPage() {
  const { data, loading, error, reload } = useAsync(() => adminApi.subjects());
  const [editing, setEditing] = useState<Subject | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditing(null); setCreating(true); };
  const openEdit = (s: Subject) => { setForm({ name: s.name, code: s.code, department: s.department }); setEditing(s); setCreating(false); };
  const close = () => { setCreating(false); setEditing(null); };

  const submit = async () => {
    if (form.name.trim().length < 2) return toast.error('Enter a subject name.');
    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateSubject(editing.id, { name: form.name.trim(), code: form.code, department: form.department });
        toast.success('Subject updated');
      } else {
        await adminApi.createSubject({ name: form.name.trim(), code: form.code, department: form.department });
        toast.success('Subject added');
      }
      close();
      await reload();
    } catch (err) {
      toast.error('Could not save subject', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await adminApi.deleteSubject(deleting.id);
      toast.success('Subject removed', { description: deleting.name });
      setDeleting(null);
      await reload();
    } catch (err) {
      toast.error('Could not remove subject', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Subject>[] = [
  { key: 'name', header: 'Subject', sortValue: (s) => s.name, render: (s) => <span className="font-medium text-ink">{s.name}</span> },
  { key: 'code', header: 'Code', sortValue: (s) => s.code, render: (s) => <span className="tabular font-mono text-[13px]">{s.code || '—'}</span> },
  { key: 'dept', header: 'Department', sortValue: (s) => s.department, render: (s) => <span className="text-ink-muted">{s.department || '—'}</span> },
  { key: 'count', header: 'Assessments', align: 'right', sortValue: (s) => s.assessmentCount ?? 0, render: (s) => <span className="tabular">{s.assessmentCount ?? 0}</span> },
  {
    key: 'actions',
    header: '',
    align: 'right',
    render: (s) =>
    <div className="flex justify-end gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${s.name}`} onClick={() => openEdit(s)}>
            <PencilIcon className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Remove ${s.name}`} onClick={() => setDeleting(s)}>
            <Trash2Icon className="h-3.5 w-3.5" />
          </Button>
        </div>

  }];


  return (
    <>
      <PageHeader
        title="Subjects"
        description="The catalogue teachers pick from when creating an examination."
        actions={<Button variant="primary" onClick={openCreate} leftIcon={<PlusIcon className="h-4 w-4" />}>Add subject</Button>} />
      

      {loading && <LoadingState rows={6} label="Loading subjects" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable
        caption="Subject catalogue"
        columns={columns}
        rows={data}
        rowKey={(s) => s.id}
        pageSize={12}
        empty={<EmptyState icon={BookOpenIcon} title="No subjects yet" description="Add the subjects examinations are created against." />} />

      }

      <Modal
        open={creating || !!editing}
        onClose={() => (saving ? undefined : close())}
        title={editing ? 'Edit subject' : 'Add subject'}
        footer={
        <>
            <Button variant="ghost" onClick={close} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={() => void submit()} loading={saving} data-autofocus>
              {editing ? 'Save changes' : 'Add subject'}
            </Button>
          </>
        }>
        
        <div className="space-y-4">
          <Field label="Subject name" htmlFor="sub-name" required>
            <Input id="sub-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Database Management Systems" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" htmlFor="sub-code">
              <Input id="sub-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CS-301" />
            </Field>
            <Field label="Department" htmlFor="sub-dept">
              <Input id="sub-dept" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Computer Engineering" />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Remove subject"
        description={deleting ? `${deleting.name} will be removed from the catalogue.` : ''}
        confirmLabel="Remove"
        tone="danger"
        loading={saving}
        onConfirm={() => void remove()}
        onClose={() => setDeleting(null)} />
      
    </>);

}
