import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileTextIcon } from 'lucide-react';
import { QuestionTypeBadge } from '../../components/assessments/QuestionTypeBadge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchBar } from '../../components/ui/SearchBar';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { questionApi } from '../../services/questionApi';
import type { QuestionType, QuestionWithAssessment } from '../../types/assessment';

export function QuestionsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [type, setType] = useState<QuestionType | 'All'>('All');
  const { data, loading, error, reload } = useAsync(() => questionApi.list({ search: debounced, type }), [debounced, type]);

  const columns: Column<QuestionWithAssessment>[] = [
  {
    key: 'text',
    header: 'Question',
    render: (q) =>
    <div className="max-w-md">
          <p className="line-clamp-2 font-medium text-ink">{q.text}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Q{q.number} · {q.assessmentTitle}</p>
        </div>

  },
  { key: 'type', header: 'Type', render: (q) => <QuestionTypeBadge type={q.type} /> },
  { key: 'marks', header: 'Max marks', align: 'right', sortValue: (q) => q.maxMarks, render: (q) => <span className="tabular">{q.maxMarks}</span> },
  { key: 'rubric', header: 'Rubric', align: 'right', render: (q) => <span className="tabular">{q.rubric.length} criteria</span> },
  { key: 'concepts', header: 'Concepts', align: 'right', render: (q) => <span className="tabular">{q.expectedConcepts.length}</span> }];


  return (
    <>
      <PageHeader title="Questions" description="Model answers, expected concepts and rubrics that the AI evaluates against." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBar value={search} onChange={setSearch} placeholder="Search question text or assessment" className="sm:w-80" label="Search questions" />
        <SegmentedControl
          label="Filter by type"
          value={type}
          onChange={setType}
          options={[
          { value: 'All', label: 'All types' },
          { value: 'text', label: 'Text' },
          { value: 'handwritten', label: 'Handwritten' },
          { value: 'programming', label: 'Programming' }]
          } />
        
      </div>
      {loading && <LoadingState rows={6} />}
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {data && !loading &&
      <DataTable
        caption="Question bank"
        columns={columns}
        rows={data}
        rowKey={(q) => q.id}
        onRowClick={(q) => navigate(`/teacher/questions/${q.id}`)}
        pageSize={10}
        empty={
        <EmptyState
          icon={FileTextIcon}
          title="No questions found"
          description="Try another search term or type."
          action={
          <Button
            onClick={() => {
              setSearch('');
              setType('All');
            }}>
            
                  Clear filters
                </Button>
          } />

        } />

      }
    </>);

}