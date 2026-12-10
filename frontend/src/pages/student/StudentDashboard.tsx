import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, AwardIcon, CalendarClockIcon, ScanSearchIcon, UserCheckIcon } from 'lucide-react';
import { EvaluationProgress } from '../../components/student/EvaluationProgress';
import { buttonStyles } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { Panel } from '../../components/ui/Panel';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { studentApi } from '../../services/studentApi';
import { dueLabel, formatDate, formatMarks, toPercent } from '../../utils/format';

export function StudentDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => studentApi.myAssessments());
  const firstName = user?.name.split(' ')[0] ?? 'Student';

  const groups = useMemo(() => {
    const all = data ?? [];
    const open = all.filter((a) => a.status === 'In Progress' || a.status === 'Upcoming').sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
    return {
      next: open[0] ?? null,
      upcoming: open.slice(1),
      submitted: all.filter((a) => a.status === 'Submitted' || a.status === 'Evaluating'),
      results: all.filter((a) => a.status === 'Result Published')
    };
  }, [data]);

  if (loading) return <LoadingState variant="workspace" label="Loading your dashboard" />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  const { next } = groups;

  return (
    <>
      <div className="mb-6">
        <h1 className="font-serif text-[28px] font-semibold tracking-tight text-ink">Welcome back, {firstName}</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {groups.upcoming.length + (next ? 1 : 0)} open assessments · {groups.submitted.length} being evaluated · {groups.results.length} results published
        </p>
      </div>

      {next &&
      <section aria-labelledby="next-up" className="mb-8 grid gap-6 rounded-2xl bg-navy-900 p-6 text-white sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p id="next-up" className="text-sm font-medium text-[#4FD1AE]">
              Next up · {dueLabel(next.dueDate)}
            </p>
            <h2 className="mt-2 font-serif text-[26px] font-semibold leading-tight">{next.title}</h2>
            <p className="mt-1 text-sm text-navy-300">{next.subject} · {next.totalQuestions} questions · {next.maxMarks} marks</p>
            <div className="mt-5 max-w-sm">
              <div className="mb-1.5 flex justify-between text-xs text-navy-300">
                <span>{next.answered} of {next.totalQuestions} answered</span>
                <span className="tabular">{toPercent(next.answered, next.totalQuestions)}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#4FD1AE]" style={{ width: `${toPercent(next.answered, next.totalQuestions)}%` }} />
              </div>
            </div>
          </div>
          <Link to={`/student/assessment/${next.assessmentId}`} className={buttonStyles({ variant: 'accent', size: 'lg' })}>
            {next.answered ? 'Continue answering' : 'Start assessment'}
            <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      }

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title="Submitted assessments" description="Your answers move through AI evaluation, then your teacher's review." bodyClassName="p-0">
            {groups.submitted.length ?
            <ul>
                {groups.submitted.map((a) =>
              <li key={a.assessmentId} className="border-b border-line px-5 py-4 last:border-0">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{a.title}</p>
                        <p className="text-xs text-ink-muted">Submitted {a.submittedAt && formatDate(a.submittedAt)} · {a.subject}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={a.status} />
                        <Link to={`/student/assessment/${a.assessmentId}`} className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
                          View submission
                        </Link>
                      </div>
                    </div>
                    <EvaluationProgress status={a.status} />
                  </li>
              )}
              </ul> :

            <EmptyState icon={ScanSearchIcon} title="Nothing being evaluated" description="Submitted assessments will show their evaluation progress here." />
            }
          </Panel>

          <Panel title="Upcoming assessments" bodyClassName="p-0">
            {groups.upcoming.length ?
            <ul>
                {groups.upcoming.map((a) =>
              <li key={a.assessmentId} className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 last:border-0">
                    <CalendarClockIcon className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{a.title}</p>
                      <p className="text-xs text-ink-muted">{a.subject} · {dueLabel(a.dueDate)}</p>
                    </div>
                    <ProgressBar value={a.answered} max={a.totalQuestions} size="sm" className="w-28" label={`${a.title} progress`} />
                    <Link to={`/student/assessment/${a.assessmentId}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                      Open
                    </Link>
                  </li>
              )}
              </ul> :

            <EmptyState icon={CalendarClockIcon} title="No other upcoming assessments" />
            }
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel
            title="Recent results"
            bodyClassName="p-0"
            actions={
            <Link to="/student/results" className="text-[13px] font-medium text-accent hover:underline">
                All results
              </Link>
            }>
            
            {groups.results.length ?
            <ul>
                {groups.results.map((a) =>
              <li key={a.assessmentId}>
                    <Link to={`/student/results/${a.assessmentId}`} className="flex items-center gap-4 border-b border-line px-5 py-4 transition-colors last:border-0 hover:bg-canvas">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-success">
                          <UserCheckIcon className="h-3 w-3" aria-hidden="true" />
                          Teacher approved
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular text-lg font-semibold text-ink">{formatMarks(a.score ?? 0)}<span className="text-sm font-normal text-ink-muted">/{a.maxMarks}</span></p>
                        <p className="tabular text-xs text-ink-muted">{toPercent(a.score ?? 0, a.maxMarks)}%</p>
                      </div>
                    </Link>
                  </li>
              )}
              </ul> :

            <EmptyState icon={AwardIcon} title="No results yet" description="Results appear after your teacher approves them." />
            }
          </Panel>

          <section className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <h2 className="text-[15px] font-semibold text-ink">How your answers are marked</h2>
            <ol className="mt-3 space-y-2.5 text-[13px] text-ink-soft">
              <li><strong className="font-medium text-ink">AI reads your answer</strong> and compares it with the model answer and rubric.</li>
              <li><strong className="font-medium text-ink">Your teacher reviews</strong> every suggestion and decides the final marks.</li>
              <li><strong className="font-medium text-ink">You see the result</strong> only after your teacher approves it.</li>
            </ol>
          </section>
        </div>
      </div>
    </>);

}