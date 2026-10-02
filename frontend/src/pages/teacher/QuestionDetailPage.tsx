import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PencilIcon, SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import { QuestionTypeBadge } from '../../components/assessments/QuestionTypeBadge';
import { RubricEditor, rubricTotal } from '../../components/assessments/RubricEditor';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { TagInput } from '../../components/ui/TagInput';
import { useAsync } from '../../hooks/useAsync';
import { questionApi } from '../../services/questionApi';
import type { Question, QuestionType } from '../../types/assessment';
import { questionTypeLabel } from '../../utils/format';

export function QuestionDetailPage() {
  const { id = '' } = useParams();
  const { data, loading, error, reload, setData } = useAsync(() => questionApi.get(id), [id]);
  const [form, setForm] = useState<Question | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (loading) return <LoadingState variant="workspace" label="Loading question" />;
  if (error || !data || !form) return <ErrorState title="Question unavailable" message={error ?? 'Not found'} onRetry={() => void reload()} />;

  const patch = (p: Partial<Question>) => setForm((f) => f ? { ...f, ...p } : f);
  const rubricOk = rubricTotal(form.rubric) === form.maxMarks && form.rubric.every((r) => r.criteria.trim());
  const textOk = form.text.trim().length >= 10;

  const cancel = () => {
    setForm(data);
    setEditing(false);
    setShowErrors(false);
  };

  const save = async () => {
    setShowErrors(true);
    if (!textOk || !rubricOk) {
      toast.error('Fix the highlighted fields before saving');
      return;
    }
    setSaving(true);
    try {
      const updated = await questionApi.update(form.id, form);
      setData(() => updated);
      setEditing(false);
      setShowErrors(false);
      toast.success('Question updated', { description: 'New submissions will be evaluated against these changes.' });
    } catch (err) {
      toast.error('Could not save', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        back={{ to: `/teacher/assessments/${data.assessmentId}`, label: data.assessmentTitle }}
        title={`Question ${data.number}`}
        meta={
        <>
            <QuestionTypeBadge type={form.type} />
            <span>{form.maxMarks} marks</span>
            <span>{data.subject}</span>
          </>
        }
        actions={
        editing ?
        <>
              <Button variant="ghost" onClick={cancel} disabled={saving}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void save()} loading={saving} leftIcon={<SaveIcon className="h-4 w-4" />}>
                Save changes
              </Button>
            </> :

        <Button variant="secondary" onClick={() => setEditing(true)} leftIcon={<PencilIcon className="h-4 w-4" />}>
              Edit question
            </Button>

        } />
      

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Question & model answer">
            <div className="space-y-5">
              <Field label="Question" htmlFor="q-text" error={showErrors && !textOk ? 'Write the full question.' : null}>
                {editing ?
                <Textarea id="q-text" rows={3} value={form.text} onChange={(e) => patch({ text: e.target.value })} invalid={showErrors && !textOk} /> :

                <p id="q-text" className="text-[15px] leading-relaxed text-ink">{form.text}</p>
                }
              </Field>
              <Field label="Model answer" htmlFor="q-model">
                {editing ?
                <Textarea id="q-model" rows={8} value={form.modelAnswer} onChange={(e) => patch({ modelAnswer: e.target.value })} /> :

                <p id="q-model" className="whitespace-pre-line rounded-lg bg-canvas p-4 text-sm leading-relaxed text-ink-soft">{form.modelAnswer}</p>
                }
              </Field>
            </div>
          </Panel>
          <Panel title="Rubric" description="Each criterion is scored separately by the AI and shown to you in the evaluation workspace.">
            <RubricEditor rubric={form.rubric} onChange={(rubric) => patch({ rubric })} maxMarks={form.maxMarks} readOnly={!editing} idPrefix="detail" showErrors={showErrors} />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Settings">
            <div className="space-y-4">
              <Field label="Question type" htmlFor="q-type">
                <Select id="q-type" value={form.type} disabled={!editing} onChange={(e) => patch({ type: e.target.value as QuestionType })}>
                  {(['text', 'handwritten', 'programming'] as QuestionType[]).map((t) =>
                  <option key={t} value={t}>
                      {questionTypeLabel[t]}
                    </option>
                  )}
                </Select>
              </Field>
              <Field label="Maximum marks" htmlFor="q-marks">
                <Input id="q-marks" type="number" min={0.5} step={0.5} value={form.maxMarks} readOnly={!editing} onChange={(e) => patch({ maxMarks: Number(e.target.value) })} />
              </Field>
            </div>
          </Panel>
          <Panel title="Expected concepts">
            <TagInput id="q-concepts" value={form.expectedConcepts} onChange={(expectedConcepts) => patch({ expectedConcepts })} tone="accent" disabled={!editing} />
          </Panel>
          <Panel title="Important keywords">
            <TagInput id="q-keywords" value={form.keywords} onChange={(keywords) => patch({ keywords })} disabled={!editing} />
          </Panel>
        </div>
      </div>
    </>);

}