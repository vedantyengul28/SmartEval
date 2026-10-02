import { activity, assessments, notifications, questions, students, studentAssessments, submissions } from '../data/mockData';
import { analytics, evaluationActivity, teacherStats } from '../data/operationsData';
import type { ActivityItem, ActivityPoint, AnalyticsData, AppNotification, SearchResult, TeacherStats } from '../types/operations';
import type { UserRole } from '../types/user';
import { apiClient, request } from './apiClient';

/** Dashboard, analytics, notifications and global search endpoints. */
export const dashboardApi = {
  teacherStats: () => request<TeacherStats>(() => teacherStats, () => apiClient.get('/dashboard/teacher/stats')),

  evaluationActivity: () => request<ActivityPoint[]>(() => evaluationActivity, () => apiClient.get('/dashboard/teacher/activity-chart')),

  recentActivity: () => request<ActivityItem[]>(() => activity.slice(0, 6), () => apiClient.get('/dashboard/teacher/activity')),

  analytics: () => request<AnalyticsData>(() => analytics, () => apiClient.get('/analytics'), 700),

  notifications: (role: UserRole) =>
  request<AppNotification[]>(() => notifications.filter((n) => n.audience === role), () => apiClient.get('/notifications'), 250),

  markAllRead: (role: UserRole) =>
  request<{ok: true;}>(
    () => {
      notifications.forEach((n) => {
        if (n.audience === role) n.read = true;
      });
      return { ok: true };
    },
    () => apiClient.post('/notifications/read-all'),
    200
  ),

  search: (query: string, role: UserRole) =>
  request<SearchResult[]>(
    () => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const has = (...values: string[]) => values.some((v) => v.toLowerCase().includes(q));

      if (role === 'student') {
        return studentAssessments.
        filter((a) => has(a.title, a.subject)).
        map((a) => ({
          id: a.assessmentId,
          category: 'Assessment' as const,
          title: a.title,
          subtitle: `${a.subject} · ${a.status}`,
          href: a.status === 'Result Published' ? `/student/results/${a.assessmentId}` : `/student/assessment/${a.assessmentId}`
        }));
      }

      const found: SearchResult[] = [
      ...students.filter((s) => has(s.name, s.rollNo)).map((s) => ({ id: s.id, category: 'Student' as const, title: s.name, subtitle: `${s.rollNo} · ${s.division}`, href: `/teacher/submissions?q=${encodeURIComponent(s.name)}` })),
      ...assessments.filter((a) => has(a.title, a.subject)).map((a) => ({ id: a.id, category: 'Assessment' as const, title: a.title, subtitle: `${a.subject} · ${a.status}`, href: `/teacher/assessments/${a.id}` })),
      ...questions.filter((qn) => has(qn.text)).map((qn) => ({ id: qn.id, category: 'Question' as const, title: qn.text, subtitle: `Q${qn.number} · ${qn.maxMarks} marks`, href: `/teacher/questions/${qn.id}` })),
      ...submissions.filter((s) => has(s.studentName, s.assessmentTitle)).map((s) => ({ id: s.id, category: 'Submission' as const, title: `${s.studentName} — ${s.assessmentTitle}`, subtitle: `Q${s.questionNumber} · ${s.status}`, href: `/teacher/evaluations/${s.id}` }))];

      return found.slice(0, 12);
    },
    () => apiClient.get('/search', { params: { q: query } }),
    200
  )
};