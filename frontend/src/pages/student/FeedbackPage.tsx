import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareTextIcon } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Panel } from '../../components/ui/Panel';
import { useAsync } from '../../hooks/useAsync';
import { resultApi } from '../../services/resultApi';
import { formatMarks } from '../../utils/format';

export function FeedbackPage() {
  const { data, loading, error, reload } = useAsync(() => resultApi.myResults());

  const toRevisit = useMemo(
    () =>
    (data ?? []).flatMap((r) =>
    r.questions.flatMap((q) => q.missingConcepts.map((concept) => ({ concept, source: `${r.assessmentTitle} · Q${q.questionNumber}`, id: r.assessmentId })))
    ),
    [data]
  );

  if (loading) return <LoadingState variant="list" rows={5} />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;

  return (
    <>
      <PageHeader title="Feedback" description="Everything your teachers have told you, in one place — and what to work on next." />
      {!data?.length ?
      <div className="rounded-xl border border-line bg-surface">
          <EmptyState icon={MessageSquareTextIcon} title="No feedback yet" description="Feedback appears once your teacher approves a result." />
        </div> :

      <div className="grid gap-6 lg:grid-cols-3">
          <Panel title="Concepts to revisit" description="Collected from all approved results" className="h-fit lg:order-2">
            {toRevisit.length ?
          <ul className="space-y-3">
                {toRevisit.map((c) =>
            <li key={`${c.source}-${c.concept}`}>
                    <p className="text-[13px] font-medium text-ink">{c.concept}</p>
                    <Link to={`/student/results/${c.id}`} className="text-xs text-ink-muted hover:text-accent hover:underline">
                      {c.source}
                    </Link>
                  </li>
            )}
              </ul> :

          <p className="text-sm text-ink-muted">Nothing to revisit — great work.</p>
          }
          </Panel>
          <div className="space-y-6 lg:col-span-2">
            {data.map((r) =>
          <Panel key={r.assessmentId} title={r.assessmentTitle} description={`Reviewed by ${r.approvedBy}`} bodyClassName="p-0">
                <ul>
                  {r.questions.map((q) =>
              <li key={q.questionNumber} className="border-b border-line px-5 py-4 last:border-0">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-[13px] font-medium text-ink">
                          Q{q.questionNumber}. {q.questionText}
                        </p>
                        <span className="tabular shrink-0 text-sm font-semibold text-ink">
                          {formatMarks(q.teacherFinal)}/{q.maxMarks}
                        </span>
                      </div>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{q.feedback}</p>
                      {q.teacherComment && <p className="mt-2 border-l-2 border-navy-900 pl-3 text-[13px] text-ink-soft">{q.teacherComment}</p>}
                    </li>
              )}
                </ul>
              </Panel>
          )}
          </div>
        </div>
      }
    </>);

}