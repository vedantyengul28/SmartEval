import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SubmissionsTable } from '../../components/submissions/SubmissionsTable';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { assessmentApi } from '../../services/assessmentApi';
import { submissionApi } from '../../services/submissionApi';
import type { QuestionType } from '../../types/assessment';
import type { EvaluationStatus } from '../../types/evaluation';

const statuses: (EvaluationStatus | 'All')[] = ['All', 'Submitted', 'Processing', 'AI Evaluated', 'Needs Review', 'Approved', 'Published', 'Failed'];

export function SubmissionsPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebounce(search);
  const [status, setStatus] = useState<EvaluationStatus | 'All'>('All');
  const [assessmentId, setAssessmentId] = useState('All');
  const [type, setType] = useState<QuestionType | 'All'>('All');

  const { data, loading, error, reload } = useAsync(() => submissionApi.list({ search: debounced, status, assessmentId, type }), [debounced, status, assessmentId, type]);
  const { data: assessments } = useAsync(() => assessmentApi.list());

  const clear = () => {
    setSearch('');
    setStatus('All');
    setAssessmentId('All');
    setType('All');
  };

  return (
    <>
      <PageHeader title="Submissions" description="Every answer students have submitted, across text, handwritten and programming questions." />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_200px_220px_180px]">
        <SearchBar value={search} onChange={setSearch} placeholder="Search student, roll no. or question" label="Search submissions" />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as EvaluationStatus | 'All')}>
          {statuses.map((s) =>
          <option key={s} value={s}>
              {s === 'All' ? 'All statuses' : s}
            </option>
          )}
        </Select>
        <Select aria-label="Filter by assessment" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
          <option value="All">All assessments</option>
          {assessments?.map((a) =>
          <option key={a.id} value={a.id}>
              {a.title}
            </option>
          )}
        </Select>
        <Select aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value as QuestionType | 'All')}>
          <option value="All">All answer types</option>
          <option value="text">Text answer</option>
          <option value="handwritten">Handwritten</option>
          <option value="programming">Programming</option>
        </Select>
      </div>
      {loading && <LoadingState rows={8} label="Loading submissions" />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading && <SubmissionsTable rows={data} emptyAction={<Button onClick={clear}>Clear filters</Button>} />}
    </>);

}