import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowRightIcon, CalendarClockIcon, CircleCheckIcon, CloudIcon, CloudOffIcon, LoaderCircleIcon, SaveIcon, SendIcon } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { QuestionTypeBadge } from '../../components/assessments/QuestionTypeBadge';
import { CodeAnswerEditor } from '../../components/submission/CodeAnswerEditor';
import { HandwrittenAnswerUploader } from '../../components/submission/HandwrittenAnswerUploader';
import { QuestionNavigator } from '../../components/submission/QuestionNavigator';
import { TextAnswerEditor } from '../../components/submission/TextAnswerEditor';
import { useAnswerSheet } from '../../components/submission/useAnswerSheet';
import { EvaluationProgress } from '../../components/student/EvaluationProgress';
import { Button, buttonStyles } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAsync } from '../../hooks/useAsync';
import { assessmentApi } from '../../services/assessmentApi';
import { studentApi } from '../../services/studentApi';
import { dueLabel, formatDateTime, timeAgo } from '../../utils/format';

export function AssessmentSubmissionPage() {
  const { id = '' } = useParams();
  const meta = useAsync(() => studentApi.myAssessment(id), [id]);
  const qs = useAsync(() => assessmentApi.getQuestions(id), [id]);
  const sheet = useAnswerSheet(id, qs.data);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (meta.loading || qs.loading || !sheet.loaded) return <LoadingState variant="workspace" label="Loading assessment" />;
  if (meta.error || qs.error || !meta.data) return <ErrorState message={meta.error ?? qs.error ?? 'Not found'} onRetry={() => void meta.reload()} />;

  const assessment = meta.data;
  const questions = qs.data ?? [];
  const locked = !['Upcoming', 'In Progress'].includes(assessment.status);

  if (sheet.submittedAt || locked) {
    const status = sheet.submittedAt ? 'Submitted' : assessment.status;
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader back={{ to: '/student/assessments', label: 'My assessments' }} title={assessment.title} description={assessment.subject} />
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          className="rounded-xl border border-line bg-surface p-6 shadow-card">
          
          <div className="flex items-start gap-3">
            <CircleCheckIcon className="mt-0.5 h-6 w-6 shrink-0 text-success" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold text-ink">Your answers have been submitted</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Submitted {formatDateTime(sheet.submittedAt ?? assessment.submittedAt ?? new Date().toISOString())}. Answers can no longer be edited.
              </p>
            </div>
          </div>
          <div className="mt-6">
            <EvaluationProgress status={status === 'Submitted' ? 'Submitted' : assessment.status} />
          </div>
          <p className="mt-5 text-[13px] text-ink-soft">
            SmartEval will evaluate your answers and suggest marks. Your teacher reviews every suggestion — you'll be notified when your result is approved and published.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {assessment.status === 'Result Published' ?
            <Link to={`/student/results/${assessment.assessmentId}`} className={buttonStyles({ variant: 'primary' })}>
                View result
              </Link> :

            <Link to="/student/submissions" className={buttonStyles({ variant: 'primary' })}>
                Track my submissions
              </Link>
            }
            <Link to="/student/dashboard" className={buttonStyles({ variant: 'secondary' })}>
              Back to dashboard
            </Link>
          </div>
        </motion.section>
      </div>);

  }

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader back={{ to: '/student/assessments', label: 'My assessments' }} title={assessment.title} description={`${assessment.subject} · ${dueLabel(assessment.dueDate)}`} />
        <div className="rounded-xl border border-line bg-surface">
          <EmptyState icon={CalendarClockIcon} title="Questions aren't available yet" description="Your teacher hasn't opened this assessment. You'll get a notification when you can start answering." />
        </div>
      </div>);

  }

  const q = questions[sheet.activeIndex];
  const answer = q ? sheet.answers[q.id] ?? {} : {};
  const unanswered = questions.length - sheet.answeredCount;

  const saveIndicator = {
    idle: { icon: CloudIcon, text: 'Changes save automatically', className: 'text-ink-muted' },
    saving: { icon: LoaderCircleIcon, text: 'Saving…', className: 'text-ink-muted' },
    saved: { icon: CloudIcon, text: `Saved ${sheet.savedAt ? timeAgo(sheet.savedAt) : ''}`, className: 'text-success' },
    error: { icon: CloudOffIcon, text: 'Not saved — retry', className: 'text-danger' }
  }[sheet.saveStatus];
  const SaveIcon2 = saveIndicator.icon;

  return (
    <>
      <PageHeader
        back={{ to: '/student/assessments', label: 'My assessments' }}
        title={assessment.title}
        meta={
        <>
            <StatusBadge status={assessment.status} />
            <span>{assessment.subject}</span>
            <span className="font-medium text-warning">{dueLabel(assessment.dueDate)}</span>
            <span className="tabular">
              {sheet.answeredCount} of {questions.length} answered
            </span>
          </>
        }
        actions={
        <>
            <span className={`mr-1 inline-flex items-center gap-1.5 text-xs ${saveIndicator.className}`} aria-live="polite">
              <SaveIcon2 className={sheet.saveStatus === 'saving' ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden="true" />
              {saveIndicator.text}
            </span>
            <Button variant="secondary" onClick={() => void sheet.save(true)} disabled={sheet.saveStatus === 'saving'} leftIcon={<SaveIcon className="h-4 w-4" />}>
              Save draft
            </Button>
            <Button variant="primary" onClick={() => setConfirmOpen(true)} leftIcon={<SendIcon className="h-4 w-4" />}>
              Submit
            </Button>
          </>
        } />
      

      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <QuestionNavigator questions={questions} activeIndex={sheet.activeIndex} onSelect={sheet.setActiveIndex} isAnswered={sheet.isAnswered} />

        {q &&
        <AnimatePresence mode="wait" initial={false}>
            <motion.div
            key={q.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="min-w-0">
            
              <div className={q.type === 'text' ? 'grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]' : 'space-y-5'}>
                <section aria-labelledby="question-text" className="h-fit rounded-xl border border-line bg-surface p-5 shadow-card">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-semibold text-ink">Question {sheet.activeIndex + 1}</span>
                    <QuestionTypeBadge type={q.type} />
                    <span>{q.maxMarks} marks</span>
                  </div>
                  <h2 id="question-text" className="mt-3 text-[17px] font-medium leading-relaxed text-ink">
                    {q.text}
                  </h2>
                </section>

                <section aria-label="Answer" className="rounded-xl border border-line bg-surface p-5 shadow-card">
                  {q.type === 'text' && <TextAnswerEditor questionId={q.id} value={answer.text ?? ''} onChange={(text) => sheet.update(q.id, { text })} maxMarks={q.maxMarks} />}
                  {q.type === 'handwritten' && <HandwrittenAnswerUploader fileName={answer.fileName} onUploaded={(fileName) => sheet.update(q.id, { fileName })} />}
                  {q.type === 'programming' &&
                <CodeAnswerEditor
                  code={answer.code ?? q.starterCode ?? ''}
                  language={answer.language ?? q.language ?? 'java'}
                  testCases={q.testCases ?? []}
                  onChange={(patch) => sheet.update(q.id, patch)} />

                }
                </section>
              </div>

              <div className="mt-5 flex justify-between">
                <Button variant="ghost" disabled={sheet.activeIndex === 0} onClick={() => sheet.setActiveIndex(sheet.activeIndex - 1)} leftIcon={<ArrowLeftIcon className="h-4 w-4" />}>
                  Previous
                </Button>
                {sheet.activeIndex < questions.length - 1 ?
              <Button variant="secondary" onClick={() => sheet.setActiveIndex(sheet.activeIndex + 1)} rightIcon={<ArrowRightIcon className="h-4 w-4" />}>
                    Next question
                  </Button> :

              <Button variant="primary" onClick={() => setConfirmOpen(true)} leftIcon={<SendIcon className="h-4 w-4" />}>
                    Review & submit
                  </Button>
              }
              </div>
            </motion.div>
          </AnimatePresence>
        }
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          void sheet.submit().then(() => setConfirmOpen(false));
        }}
        loading={sheet.submitting}
        title="Submit your answers?"
        description={
        unanswered > 0 ?
        `${unanswered} of ${questions.length} questions are still unanswered. You won't be able to edit your answers after submitting.` :
        "All questions are answered. You won't be able to edit your answers after submitting."
        }
        confirmLabel="Submit answers"
        tone={unanswered > 0 ? 'danger' : 'primary'} />
      
    </>);

}