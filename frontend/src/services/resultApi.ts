import { results, studentResults } from '../data/mockData';
import type { ResultFilters, ResultRecord, StudentResult } from '../types/evaluation';
import { apiClient, request } from './apiClient';

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30 };

/** /results — teacher-approved marks; students only ever see approved/published results. */
export const resultApi = {
  list: (filters: ResultFilters = {}) =>
  request<ResultRecord[]>(
    () => {
      const search = filters.search?.trim().toLowerCase() ?? '';
      const days = filters.range ? RANGE_DAYS[filters.range] : undefined;
      const since = days ? Date.now() - days * 86_400_000 : 0;
      return results.
      filter(
        (r) =>
        (!filters.assessmentId || filters.assessmentId === 'All' || r.assessmentId === filters.assessmentId) && (
        !search || r.studentName.toLowerCase().includes(search) || r.rollNo.includes(search)) && (
        !filters.status || filters.status === 'All' || r.status === filters.status) &&
        new Date(r.date).getTime() >= since
      ).
      sort((a, b) => b.date.localeCompare(a.date));
    },
    () => apiClient.get('/results', { params: filters })
  ),

  myResults: () =>
  request<StudentResult[]>(() => studentResults, () => apiClient.get('/students/me/results')),

  myResult: (assessmentId: string) =>
  request<StudentResult>(
    () => {
      const found = studentResults.find((r) => r.assessmentId === assessmentId);
      if (!found) throw new Error('This result has not been published yet.');
      return found;
    },
    () => apiClient.get(`/students/me/results/${assessmentId}`)
  )
};