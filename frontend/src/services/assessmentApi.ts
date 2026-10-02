import { assessments, questions } from '../data/mockData';
import type { Assessment, AssessmentDraft, AssessmentFilters, Question } from '../types/assessment';
import { apiClient, request } from './apiClient';

function progressOf(a: Assessment) {
  return a.submissions === 0 ? 0 : a.evaluated / a.submissions;
}

/** /assessments — CRUD for teacher assessments. */
export const assessmentApi = {
  list: (filters: AssessmentFilters = {}) =>
  request<Assessment[]>(
    () => {
      const search = filters.search?.trim().toLowerCase() ?? '';
      const list = assessments.filter(
        (a) =>
        (!search || a.title.toLowerCase().includes(search) || a.subject.toLowerCase().includes(search)) && (
        !filters.subject || filters.subject === 'All' || a.subject === filters.subject) && (
        !filters.status || filters.status === 'All' || a.status === filters.status)
      );
      const sort = filters.sort ?? 'updated';
      return [...list].sort((x, y) => {
        if (sort === 'name') return x.title.localeCompare(y.title);
        if (sort === 'progress') return progressOf(y) - progressOf(x);
        return y.updatedAt.localeCompare(x.updatedAt);
      });
    },
    () => apiClient.get('/assessments', { params: filters })
  ),

  get: (id: string) =>
  request<Assessment>(
    () => {
      const found = assessments.find((a) => a.id === id);
      if (!found) throw new Error('This assessment could not be found.');
      return found;
    },
    () => apiClient.get(`/assessments/${id}`)
  ),

  getQuestions: (assessmentId: string) =>
  request<Question[]>(
    () => questions.filter((q) => q.assessmentId === assessmentId).sort((a, b) => a.number - b.number),
    () => apiClient.get(`/assessments/${assessmentId}/questions`)
  ),

  subjects: () =>
  request<string[]>(
    () => Array.from(new Set(assessments.map((a) => a.subject))).sort(),
    () => apiClient.get('/subjects'),
    150
  ),

  create: (draft: AssessmentDraft) =>
  request<Assessment>(
    () => {
      const id = `a${assessments.length + 1}-${Date.now().toString(36)}`;
      const created: Assessment = {
        id,
        title: draft.title,
        subject: draft.subject,
        description: draft.description,
        durationMinutes: draft.durationMinutes,
        totalMarks: draft.totalMarks,
        questionCount: draft.questions.length,
        students: 64,
        submissions: 0,
        evaluated: 0,
        status: 'Active',
        updatedAt: new Date().toISOString(),
        dueDate: new Date(Date.now() + 7 * 86_400_000).toISOString()
      };
      assessments.unshift(created);
      draft.questions.forEach((q, index) => {
        questions.push({ ...q, id: `${id}-q${index + 1}`, assessmentId: id, number: index + 1 });
      });
      return created;
    },
    () => apiClient.post('/assessments', draft),
    900
  ),

  publishResults: (id: string) =>
  request<Assessment>(
    () => {
      const found = assessments.find((a) => a.id === id);
      if (!found) throw new Error('Assessment not found.');
      found.status = 'Published';
      found.updatedAt = new Date().toISOString();
      return found;
    },
    () => apiClient.post(`/assessments/${id}/publish`),
    700
  )
};