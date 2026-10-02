import { studentDrafts, submissions, studentAssessments } from '../data/mockData';
import type { TestCase } from '../types/assessment';
import type { RunCodeResult, Submission, SubmissionFilters } from '../types/evaluation';
import { USE_MOCKS, apiClient, request, simulateUpload } from './apiClient';

export type AnswerMap = Record<string, {text?: string;code?: string;language?: string;fileName?: string;}>;

/** /submissions — student answers (text, scanned sheets, code). */
export const submissionApi = {
  list: (filters: SubmissionFilters = {}) =>
  request<Submission[]>(
    () => {
      const search = filters.search?.trim().toLowerCase() ?? '';
      return submissions.
      filter(
        (s) =>
        (!search ||
        s.studentName.toLowerCase().includes(search) ||
        s.rollNo.includes(search) ||
        s.assessmentTitle.toLowerCase().includes(search) ||
        s.questionText.toLowerCase().includes(search)) && (
        !filters.status || filters.status === 'All' || s.status === filters.status) && (
        !filters.assessmentId || filters.assessmentId === 'All' || s.assessmentId === filters.assessmentId) && (
        !filters.type || filters.type === 'All' || s.questionType === filters.type) && (
        !filters.studentId || s.studentId === filters.studentId)
      ).
      sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    },
    () => apiClient.get('/submissions', { params: filters })
  ),

  getDraft: (assessmentId: string) =>
  request<AnswerMap>(() => studentDrafts[assessmentId] ?? {}, () => apiClient.get(`/assessments/${assessmentId}/draft`), 250),

  saveDraft: (assessmentId: string, answers: AnswerMap) =>
  request<{savedAt: string;}>(
    () => {
      studentDrafts[assessmentId] = answers;
      return { savedAt: new Date().toISOString() };
    },
    () => apiClient.put(`/assessments/${assessmentId}/draft`, { answers }),
    350
  ),

  submit: (assessmentId: string, answers: AnswerMap) =>
  request<{submittedAt: string;}>(
    () => {
      const record = studentAssessments.find((a) => a.assessmentId === assessmentId);
      const submittedAt = new Date().toISOString();
      if (record) {
        record.status = 'Submitted';
        record.submittedAt = submittedAt;
        record.answered = Object.keys(answers).length;
      }
      return { submittedAt };
    },
    () => apiClient.post(`/assessments/${assessmentId}/submit`, { answers }),
    900
  ),

  /** Multipart upload of a scanned answer sheet (PDF / PNG / JPG). */
  uploadAnswerSheet: async (file: File, onProgress: (percent: number) => void): Promise<void> => {
    if (USE_MOCKS) return simulateUpload(onProgress);
    const form = new FormData();
    form.append('file', file);
    await apiClient.post('/submissions/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => onProgress(Math.round((e.loaded ?? 0) / (e.total ?? 1) * 100))
    });
  },

  /** Express forwards code to Judge0. In demo mode results are simulated — code is NOT executed. */
  runCode: (code: string, language: string, testCases: TestCase[]) =>
  request<RunCodeResult>(
    () => {
      const looksImplemented = !/return false;\s*\n\s*}\s*\n\s*}/.test(code) && code.trim().length > 80;
      const handlesPunctuation = /isLetterOrDigit|isalnum|replace\(|\[\^a-z0-9\]|isalnum/i.test(code);
      const results = testCases.map((tc, index) => ({
        id: tc.id,
        label: tc.label,
        hidden: tc.hidden,
        runtimeMs: 1 + index * 7 % 5,
        passed: looksImplemented && (handlesPunctuation || index === 1 || index === 2)
      }));
      const passed = results.filter((r) => r.passed).length;
      return { results, simulated: true, stdout: `[${language}] ${passed}/${results.length} test cases passed (simulated run)` };
    },
    () => apiClient.post('/code/run', { code, language, testCases: testCases.map((t) => t.id) }),
    1100
  )
};