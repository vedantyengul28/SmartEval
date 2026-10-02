import { assessments, questions } from '../data/mockData';
import type { Question, QuestionType, QuestionWithAssessment } from '../types/assessment';
import { apiClient, request } from './apiClient';

function withAssessment(q: Question): QuestionWithAssessment {
  const a = assessments.find((item) => item.id === q.assessmentId);
  return { ...q, assessmentTitle: a?.title ?? 'Unknown assessment', subject: a?.subject ?? '' };
}

/** /questions — question bank, model answers and rubrics. */
export const questionApi = {
  list: (filters: {search?: string;type?: QuestionType | 'All';} = {}) =>
  request<QuestionWithAssessment[]>(
    () => {
      const search = filters.search?.trim().toLowerCase() ?? '';
      return questions.
      map(withAssessment).
      filter(
        (q) =>
        (!search || q.text.toLowerCase().includes(search) || q.assessmentTitle.toLowerCase().includes(search)) && (
        !filters.type || filters.type === 'All' || q.type === filters.type)
      );
    },
    () => apiClient.get('/questions', { params: filters })
  ),

  get: (id: string) =>
  request<QuestionWithAssessment>(
    () => {
      const found = questions.find((q) => q.id === id);
      if (!found) throw new Error('This question could not be found.');
      return withAssessment(found);
    },
    () => apiClient.get(`/questions/${id}`)
  ),

  update: (id: string, patch: Partial<Question>) =>
  request<QuestionWithAssessment>(
    () => {
      const index = questions.findIndex((q) => q.id === id);
      if (index === -1) throw new Error('Question not found.');
      questions[index] = { ...questions[index], ...patch };
      return withAssessment(questions[index]);
    },
    () => apiClient.put(`/questions/${id}`, patch),
    600
  )
};