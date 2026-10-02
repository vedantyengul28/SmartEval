import { studentAssessments, students, submissions } from '../data/mockData';
import type { StudentAssessment } from '../types/assessment';
import type { Submission } from '../types/evaluation';
import type { Student } from '../types/user';
import { apiClient, request } from './apiClient';

const CURRENT_STUDENT_ID = 'st5';

/** /students — roster for teachers, and "me" endpoints for the signed-in student. */
export const studentApi = {
  list: (search = '') =>
  request<Student[]>(
    () => {
      const q = search.trim().toLowerCase();
      return students.filter((s) => !q || s.name.toLowerCase().includes(q) || s.rollNo.includes(q));
    },
    () => apiClient.get('/students', { params: { search } })
  ),

  myAssessments: () =>
  request<StudentAssessment[]>(() => studentAssessments, () => apiClient.get('/students/me/assessments')),

  myAssessment: (assessmentId: string) =>
  request<StudentAssessment>(
    () => {
      const found = studentAssessments.find((a) => a.assessmentId === assessmentId);
      if (!found) throw new Error('This assessment is not assigned to you.');
      return found;
    },
    () => apiClient.get(`/students/me/assessments/${assessmentId}`)
  ),

  mySubmissions: () =>
  request<Submission[]>(
    () => submissions.filter((s) => s.studentId === CURRENT_STUDENT_ID),
    () => apiClient.get('/students/me/submissions')
  )
};