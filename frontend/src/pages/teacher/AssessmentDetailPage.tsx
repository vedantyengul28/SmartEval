import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarIcon, ClockIcon, FileTextIcon, InboxIcon, LayersIcon, SendIcon, TrashIcon, UserPlusIcon, UsersIcon } from 'lucide-react';
import { toast } from 'sonner';
import { QuestionCard } from '../../components/assessments/QuestionCard';
import { Avatar } from '../../components/ui/Avatar';
import { Button, buttonStyles } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SearchBar } from '../../components/ui/SearchBar';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { assessmentApi } from '../../services/assessmentApi';
import { studentApi } from '../../services/studentApi';
import { submissionApi } from '../../services/submissionApi';
import type { EnrolledStudent } from '../../types/assessment';
import type { Submission } from '../../types/evaluation';
import type { Student } from '../../types/user';
import { cn } from '../../utils/cn';
import { formatDate, formatMarks, timeAgo, toPercent } from '../../utils/format';

type Tab = 'questions' | 'submissions' | 'students';

export function AssessmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('questions');
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data: assessment, loading, error, reload, setData } = useAsync(() => assessmentApi.get(id), [id]);
  const questions = useAsync(() => assessmentApi.getQuestions(id), [id]);
  const submissions = useAsync(() => submissionApi.list({ assessmentId: id }), [id]);
  const enrollments = useAsync(() => assessmentApi.enrollments(id), [id]);
  const roster = useAsync(() => studentApi.list(''), []);

  const debouncedRosterSearch = useDebounce(rosterSearch);

  const available = useMemo(() => {
    const enrolledIds = new Set((enrollments.data ?? []).map((s) => s.id));
    const q = debouncedRosterSearch.trim().toLowerCase();
    return (roster.data ?? []).
    filter((s) => !enrolledIds.has(s.id)).
    filter((s) => !q || s.name.toLowerCase().includes(q) || s.rollNo.includes(q));
  }, [roster.data, enrollments.data, debouncedRosterSearch]);

  if (loading) return <LoadingState variant="workspace" label="Loading assessment" />;
  if (error || !assessment) {
    return <ErrorState title="Assessment unavailable" message={error ?? 'Not found'} onRetry={() => void reload()} />;
  }

  const pending = assessment.submissions - assessment.evaluated;
  const progress = toPercent(assessment.evaluated, assessment.submissions);
  const canPublish = assessment.status !== 'Draft' && assessment.status !== 'Published';

  const toggleSelected = (studentId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);else next.add(studentId);
      return next;
    });
  };

  const assign = async () => {
    if (!selected.size) return;
    setAssigning(true);
    try {
      const res = await assessmentApi.enroll(assessment.id, [...selected]);
      toast.success('Students assigned', { description: `${res.enrolled} student(s) added to this assessment.` });
      setSelected(new Set());
      setAssignOpen(false);
      await enrollments.reload();
      await reload();
    } catch (err) {
      toast.error('Could not assign students', { description: err instanceof Error ? err.message : undefined });
    } finally {
      setAssigning(false);
    }
  };

  const removeEnrollment = async (studentId: string) => {
    try {
      await assessmentApi.unenroll(assessment.id, studentId);
      toast.success('Student removed');
      await enrollments.reload();
      await reload();
    } catch (err) {
      toast.error('Could not remove student', { description: err instanceof Error ? err.message : undefined });
    }
  };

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

  const submissionColumns: Column<Submission>[] = [
  { key: 'student', header: 'Student', sortValue: (s) => s.studentName, render: (s) => <span className="font-medium text-ink">{s.studentName} <span className="font-normal text-ink-muted">· {s.rollNo}</span></span> },
  { key: 'q', header: 'Question', render: (s) => `Q${s.questionNumber}` },
  { key: 'ai', header: 'AI score', align: 'right', render: (s) => s.aiScore !== undefined ? <span className="tabular text-ai">{formatMarks(s.aiScore)}/{s.maxMarks}</span> : '—' },
  { key: 'final', header: 'Final', align: 'right', render: (s) => s.finalScore !== undefined ? <span className="tabular font-semibold text-ink">{formatMarks(s.finalScore)}/{s.maxMarks}</span> : '—' },
  { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
  { key: 'time', header: 'Submitted', sortValue: (s) => s.submittedAt, render: (s) => <span className="text-xs">{timeAgo(s.submittedAt)}</span> }];

  const enrollmentColumns: Column<EnrolledStudent>[] = [
  {
    key: 'student', header: 'Student', sortValue: (s) => s.name,
    render: (s) =>
    <div className="flex items-center gap-2.5">
          <Avatar name={s.name} size="sm" />
          <div>
            <p className="font-medium text-ink">{s.name}</p>
            <p className="text-xs text-ink-muted">{s.email}</p>
          </div>
        </div>
  },
  { key: 'roll', header: 'Roll No', sortValue: (s) => s.rollNo, render: (s) => <span className="tabular font-mono text-[13px]">{s.rollNo}</span> },
  { key: 'division', header: 'Division', sortValue: (s) => s.division, render: (s) => s.division },
  { key: 'submitted', header: 'Submitted', render: (s) => s.submitted ? <StatusBadge status="Submitted" /> : <span className="text-xs text-ink-muted">Pending</span> },
  {
    key: 'remove', header: '', align: 'right',
    render: (s) =>
    <Button variant="ghost" size="sm" leftIcon={<TrashIcon className="h-3.5 w-3.5" />} onClick={() => void removeEnrollment(s.id)}>
          Remove
        </Button>
  }];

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

      {assessment.status === 'Published' && assessment.students === 0 &&
      <div className="mb-4 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-ink">
          This assessment is published but no students are assigned yet. Use the <strong>Students</strong> tab to assign it.
        </div>
      }

      <div className="mb-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card sm:grid-cols-4 [&>*]:bg-surface">
        <div className="px-5 py-4">
          <p className="text-[13px] text-ink-muted">Submitted</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{assessment.submissions} <span className="text-sm font-normal text-ink-muted">/ {assessment.students}</span></p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[13px] text-ink-muted">Assigned students</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{assessment.students}</p>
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
        { value: 'submissions', label: 'Submissions', count: submissions.data?.length },
        { value: 'students', label: 'Students', count: enrollments.data?.length }]
        } />

      {tab === 'questions' &&
      (questions.loading ?
      <LoadingState variant="list" rows={3} /> :
      questions.error ?
      <ErrorState message={questions.error} onRetry={() => void questions.reload()} /> :

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            {questions.data?.length ?
        questions.data.map((q) => <QuestionCard key={q.id} question={q} />) :

        <EmptyState icon={FileTextIcon} title="No questions yet" description="Questions added to this assessment will appear here." />
        }
          </div>)
      }

      {tab === 'submissions' &&
      (submissions.loading ?
      <LoadingState rows={4} /> :
      submissions.error ?
      <ErrorState message={submissions.error} onRetry={() => void submissions.reload()} /> :

      <DataTable
        caption="Submissions for this assessment"
        columns={submissionColumns}
        rows={submissions.data ?? []}
        rowKey={(s) => s.id}
        onRowClick={(s) => navigate(`/teacher/evaluations/${s.id}`)}
        pageSize={8}
        empty={<EmptyState icon={InboxIcon} title="No submissions yet" description="Answers will appear here as students submit them." />} />)
      }

      {tab === 'students' &&
      <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">
              Students assigned to this assessment can see it and submit answers.
            </p>
            <Button variant="primary" leftIcon={<UserPlusIcon className="h-4 w-4" />} onClick={() => {setRosterSearch('');setAssignOpen(true);}}>
              Assign students
            </Button>
          </div>
          {enrollments.loading ?
        <LoadingState rows={4} /> :
        enrollments.error ?
        <ErrorState message={enrollments.error} onRetry={() => void enrollments.reload()} /> :

        <DataTable
          caption="Assigned students"
          columns={enrollmentColumns}
          rows={enrollments.data ?? []}
          rowKey={(s) => s.id}
          pageSize={10}
          empty={<EmptyState icon={UsersIcon} title="No students assigned" description="Assign students so the assessment appears in their portal." />} />
        }
        </>
      }

      <ConfirmDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        onConfirm={() => void publish()}
        loading={publishing}
        title="Publish results to students?"
        description={`Only teacher-approved evaluations are released. ${pending > 0 ? `${pending} submissions still awaiting review will stay hidden until you approve them.` : 'All submissions have been reviewed.'}`}
        confirmLabel="Publish results" />

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign students"
        description="Select the students who should receive this assessment."
        size="lg"
        footer={
        <>
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={assigning} disabled={!selected.size} onClick={() => void assign()}>
              Assign {selected.size > 0 ? `(${selected.size})` : ''}
            </Button>
          </>
        }>
        <SearchBar value={rosterSearch} onChange={setRosterSearch} placeholder="Search by name or roll number" label="Search students" className="mb-3" />
        <div className="max-h-80 overflow-y-auto rounded-lg border border-line">
          {roster.loading ?
          <LoadingState rows={5} /> :
          available.length ?
          <ul className="divide-y divide-line">
              {available.map((student: Student) =>
            <li key={student.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-subtle">
                    <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
                  checked={selected.has(student.id)}
                  onChange={() => toggleSelected(student.id)} />
                    <Avatar name={student.name} size="sm" />
                    <span className="flex-1">
                      <span className="block text-sm font-medium text-ink">{student.name}</span>
                      <span className="block text-xs text-ink-muted">{student.rollNo} · {student.division}</span>
                    </span>
                  </label>
                </li>
            )}
            </ul> :

          <div className={cn('p-6')}>
              <EmptyState icon={UsersIcon} title="No students to add" description="Every matching student is already assigned." />
            </div>
          }
        </div>
      </Modal>
    </>);
}
