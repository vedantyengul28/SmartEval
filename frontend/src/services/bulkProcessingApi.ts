import { bulkJobHistory, currentBulkJob, reviewExceptions } from '../data/operationsData';
import { students } from '../data/mockData';
import type { BulkJob, BulkJobSummary, ReviewException } from '../types/operations';
import { USE_MOCKS, apiClient, request, simulateUpload } from './apiClient';

/** /bulk-jobs — class answer-sheet PDFs split, OCR'd (TrOCR) and grouped per student. */
export const bulkProcessingApi = {
  currentJob: () => request<BulkJob>(() => currentBulkJob, () => apiClient.get('/bulk-jobs/current')),

  history: () => request<BulkJobSummary[]>(() => bulkJobHistory, () => apiClient.get('/bulk-jobs')),

  upload: async (file: File, onProgress: (percent: number) => void): Promise<void> => {
    if (USE_MOCKS) return simulateUpload(onProgress, 2600);
    const form = new FormData();
    form.append('file', file);
    await apiClient.post('/bulk-jobs', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => onProgress(Math.round((e.loaded ?? 0) / (e.total ?? 1) * 100))
    });
  },

  /** Creates a fresh job record for an uploaded file (demo: starts at 0 pages processed). */
  startJob: (fileName: string, sizeBytes: number, assessmentTitle: string) =>
  request<BulkJob>(
    () => ({
      ...currentBulkJob,
      id: `job-${Date.now().toString(36)}`,
      fileName,
      fileSizeMB: Math.round(sizeBytes / (1024 * 1024) * 10) / 10,
      assessmentTitle,
      uploadedAt: new Date().toISOString(),
      processedPages: 0,
      studentsIdentified: 0,
      needsReview: 0,
      failedPages: 0,
      groups: []
    }),
    () => apiClient.get('/bulk-jobs/current'),
    400
  ),

  exceptions: () => request<ReviewException[]>(() => reviewExceptions, () => apiClient.get('/bulk-jobs/exceptions')),

  resolveException: (id: string, resolution: string, studentId?: string) =>
  request<ReviewException>(
    () => {
      const found = reviewExceptions.find((e) => e.id === id);
      if (!found) throw new Error('Exception not found.');
      const student = students.find((s) => s.id === studentId);
      found.resolved = true;
      found.resolution = student ? `${resolution} → ${student.rollNo} · ${student.name}` : resolution;
      return found;
    },
    () => apiClient.post(`/bulk-jobs/exceptions/${id}/resolve`, { resolution, studentId }),
    700
  )
};