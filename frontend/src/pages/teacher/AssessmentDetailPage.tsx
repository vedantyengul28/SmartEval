import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarIcon, ClockIcon, FileTextIcon, InboxIcon, LayersIcon, SendIcon } from 'lucide-react';
import { toast } from 'sonner';
import { QuestionCard } from '../../components/assessments/QuestionCard';
import { Button, buttonStyles } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { assessmentApi } from '../../services/assessmentApi';
import { submissionApi } from '../../services/submissionApi';
import type { Submission } from '../../types/evaluation';
import { formatDate, formatMarks, timeAgo, toPercent } from '../../utils/format';

export function AssessmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'questions' | 'submissions'>('questions');
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const { data: assessment, loading, error, reload, setData } = useAsync(() => assessmentApi.get(id), [id]);
  const questions = useAsync(() => assessmentApi.getQuestions(id), [id]);
  const submissions = useAsync(() => submissionApi.list({ assessmentId: id }), [id]);

  if (loading) return <LoadingState variant="workspace" label="Loading assessment" />;
  if (error || !assessment) {
    return <ErrorState title="Assessment unavailable" message={error ?? 'Not found'} onRetry={() => void reload()} />;
  }

  const pending = assessment.submissions - assessment.evaluated;
  const progress = toPercent(assessment.evaluated, assessment.submissions);
  const canPublish = assessment.status !== 'Draft' && assessment.status !== 'Published';

  const publish = async () => {
    setPublishing(true);
    try {
      const updated = await assessmentApi.publishResults(assessment.id);
      setData(() => updated);
      toast.success('Results published', { description: 'Students can now see their teacher-approved results.' });
      setPublishOpen(false);
    } catch (err) {
      toast.error('Could not publish results', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setPublishing(false);
    }
  };

  const columns: Column<Submission>[] = [
  { key: 'student', header: 'Student', sortValue: (s) => s.studentName, render: (s) => <span className="font-medium text-ink">{s.studentName} <span className="font-normal text-ink-muted">· {s.rollNo}</span></span> },
  { key: 'q', header: 'Question', render: (s) => `Q${s.questionNumber}` },
  { key: 'ai', header: 'AI score', align: 'right', render: (s) => s.aiScore !== undefined ? <span className="tabular text-ai">{formatMarks(s.aiScore)}/{s.maxMarks}</span> : '—' },
  { key: 'final', header: 'Final', align: 'right', render: (s) => s.finalScore !== undefined ? <span className="tabular font-semibold text-ink">{formatMarks(s.finalScore)}/{s.maxMarks}</span> : '—' },
  { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
  { key: 'time', header: 'Submitted', sortValue: (s) => s.submittedAt, render: (s) => <span className="text-xs">{timeAgo(s.submittedAt)}</span> }];


  return (
    <>
      <PageHeader
        back={{ to: '/teacher/assessments', label: 'All assessments' }}
        title={assessment.title}
        description={assessment.description}
        meta={
        <>
            <StatusBadge status={assessment.status} />
            <span>{assessment.subject}</span>
            <span className="inline-flex items-center gap-1"><ClockIcon className="h-3.5 w-3.5" aria-hidden="true" />{assessment.durationMinutes} min</span>
            <span className="inline-flex items-center gap-1"><FileTextIcon className="h-3.5 w-3.5" aria-hidden="true" />{assessment.totalMarks} marks</span>
            <span className="inline-flex items-center gap-1"><CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />Due {formatDate(assessment.dueDate)}</span>
          </>
        }
        actions={
        <>
            <Link to="/teacher/bulk-processing" className={buttonStyles({ variant: 'secondary' })}>
              <LayersIcon className="h-4 w-4" aria-hidden="true" />
              Upload sheets
            </Link>
            <Button variant="primary" leftIcon={<SendIcon className="h-4 w-4" />} disabled={!canPublish} onClick={() => setPublishOpen(true)}>
              {assessment.status === 'Published' ? 'Results published' : 'Publish results'}
            </Button>
          </>
        } />
      

      <div className="mb-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card sm:grid-cols-4 [&>*]:bg-surface">
        <div className="px-5 py-4">
          <p className="text-[13px] text-ink-muted">Submitted</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{assessment.submissions} <span className="text-sm font-normal text-ink-muted">/ {assessment.students}</span></p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[13px] text-ink-muted">Evaluated & approved</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{assessment.evaluated}</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[13px] text-ink-muted">Awaiting your review</p>
          <p className={pending > 0 ? 'tabular mt-1 text-xl font-semibold text-warning' : 'tabular mt-1 text-xl font-semibold text-ink'}>{pending}</p>
        </div>
        <div className="px-5 py-4">
          <ProgressBar value={progress} label="Evaluation progress" showValue tone={progress === 100 ? 'success' : 'accent'} className="mt-1" />
        </div>
      </div>

      <SegmentedControl
        label="Assessment sections"
        value={tab}
        onChange={setTab}
        className="mb-4"
        options={[
        { value: 'questions', label: 'Questions', count: questions.data?.length },
        { value: 'submissions', label: 'Submissions', count: submissions.data?.length }]
        } />
      

      {tab === 'questions' ?
      questions.loading ?
      <LoadingState variant="list" rows={3} /> :
      questions.error ?
      <ErrorState message={questions.error} onRetry={() => void questions.reload()} /> :

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {questions.data?.length ?
        questions.data.map((q) => <QuestionCard key={q.id} question={q} />) :

        <EmptyState icon={FileTextIcon} title="No questions yet" description="Questions added to this assessment will appear here." />
        }
          </div> :

      submissions.loading ?
      <LoadingState rows={4} /> :
      submissions.error ?
      <ErrorState message={submissions.error} onRetry={() => void submissions.reload()} /> :

      <DataTable
        caption="Submissions for this assessment"
        columns={columns}
        rows={submissions.data ?? []}
        rowKey={(s) => s.id}
        onRowClick={(s) => navigate(`/teacher/evaluations/${s.id}`)}
        pageSize={8}
        empty={<EmptyState icon={InboxIcon} title="No submissions yet" description="Answers will appear here as students submit them." />} />

      }

      <ConfirmDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        onConfirm={() => void publish()}
        loading={publishing}
        title="Publish results to students?"
        description={`Only teacher-approved evaluations are released. ${pending > 0 ? `${pending} submissions still awaiting review will stay hidden until you approve them.` : 'All submissions have been reviewed.'}`}
        confirmLabel="Publish results" />
      
    </>);

}