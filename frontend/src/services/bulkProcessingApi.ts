import {
  bulkJobHistory,
  currentBulkJob,
  reviewExceptions,
} from '../data/operationsData';
import { students } from '../data/mockData';
import type {
  BulkAssessmentOption,
  BulkJob,
  BulkJobDetail,
  BulkJobSummary,
  BulkOverview,
  BulkOverviewJob,
  BulkPage,
  BulkStudentOption,
  ReviewException,
} from '../types/operations';
import { USE_MOCKS, apiClient, request, simulateUpload } from './apiClient';

/** In-session mock store so demo corrections persist while the app is open. */
const mockExceptions: ReviewException[] = structuredClone(reviewExceptions);

const mockAssessments: BulkAssessmentOption[] = [
  { id: 'a6', title: 'DBMS Internal Assessment', subject: 'Database Management Systems', mode: 'offline', status: 'Published', totalMarks: 30, questionCount: 3 },
  { id: 'a1', title: 'Data Structures Mid-Term', subject: 'Data Structures', mode: 'offline', status: 'Published', totalMarks: 40, questionCount: 4 },
  { id: 'a2', title: 'Operating Systems Unit Test', subject: 'Operating Systems', mode: 'online', status: 'Published', totalMarks: 25, questionCount: 3 },
];

function mockOverview(): BulkOverview {
  const jobs: BulkOverviewJob[] = [
    {
      id: currentBulkJob.id,
      fileName: currentBulkJob.fileName,
      assessmentTitle: currentBulkJob.assessmentTitle,
      status: currentBulkJob.processedPages >= currentBulkJob.totalPages ? 'Completed' : 'Processing',
      ocrStatus: 'in_progress',
      totalPages: currentBulkJob.totalPages,
      processedPages: currentBulkJob.processedPages,
      studentsIdentified: currentBulkJob.studentsIdentified,
      needsReview: currentBulkJob.needsReview,
      failedPages: currentBulkJob.failedPages,
      uploadedAt: currentBulkJob.uploadedAt,
    },
    ...bulkJobHistory.map((j) => ({
      id: j.id,
      fileName: j.fileName,
      assessmentTitle: j.assessmentTitle,
      status: j.status,
      ocrStatus: j.status === 'Completed' ? 'completed' : 'in_progress',
      totalPages: j.totalPages,
      processedPages: j.status === 'Completed' ? j.totalPages : Math.round(j.totalPages * 0.6),
      studentsIdentified: Math.round(j.totalPages * 0.27),
      needsReview: 0,
      failedPages: 0,
      uploadedAt: j.uploadedAt,
    })),
  ];

  const totalPages = jobs.reduce((s, j) => s + j.totalPages, 0);
  const groupedPages = jobs.reduce((s, j) => s + j.processedPages, 0);
  const openExceptions = mockExceptions.filter((e) => !e.resolved);
  return {
    metrics: {
      totalFiles: jobs.length,
      totalPages,
      pagesGrouped: groupedPages,
      groupedSheets: jobs.reduce((s, j) => s + j.studentsIdentified, 0),
      studentsIdentified: jobs.reduce((s, j) => s + j.studentsIdentified, 0),
      pending: Math.max(0, totalPages - groupedPages),
      failed: jobs.filter((j) => j.status === 'Failed').length,
      missingRolls: openExceptions.filter((e) => e.type === 'Missing Roll Number').length,
      unidentified: openExceptions.filter((e) => e.type === 'Student Identification Failed' || e.type === 'Invalid Student ID').length,
      manualCorrections: openExceptions.length,
    },
    jobs,
  };
}

function mockJobDetail(id: string): BulkJobDetail {
  const job = id === currentBulkJob.id ? currentBulkJob : null;
  const base = job ?? currentBulkJob;
  const pages: BulkPage[] = [];
  let pageNumber = 1;
  for (const g of base.groups) {
    const count = 2 + (pageNumber % 3);
    for (let i = 0; i < count; i++) {
      const needsReview = g.status === 'Manual Review' || g.status === 'Failed';
      pages.push({
        id: `p-${pageNumber}`,
        fileId: 'f-1',
        fileName: base.fileName,
        pageNumber,
        ocrText: needsReview ? '' : `Roll No: ${g.rollNo}\nAnswer: ${g.studentName}'s response for this question, transcribed by TrOCR.`,
        ocrConfidence: needsReview ? g.ocrConfidence / 100 : 0.9,
        detectedRollNo: needsReview && g.status === 'Failed' ? null : g.rollNo,
        status: needsReview ? 'Needs Review' : 'Completed',
        matchedStudentId: needsReview ? null : `st${pageNumber}`,
        studentName: needsReview ? null : g.studentName,
        rollNo: needsReview ? null : g.rollNo,
        submissionId: needsReview ? null : `sub-${pageNumber}`,
        groupKey: g.rollNo,
        questionId: null,
        error: null,
        imageUrl: '',
      });
      pageNumber++;
    }
  }
  return {
    id: base.id,
    fileName: base.fileName,
    assessmentId: 'a6',
    assessmentTitle: base.assessmentTitle,
    status: base.processedPages >= base.totalPages ? 'Completed' : 'Processing',
    ocrStatus: 'completed',
    uploadedAt: base.uploadedAt,
    totalPages: pages.length,
    processedPages: pages.length,
    studentsIdentified: base.groups.filter((g) => g.status === 'Completed').length,
    needsReview: pages.filter((p) => p.status === 'Needs Review').length,
    failedPages: pages.filter((p) => p.status === 'Failed').length,
    files: [{ id: 'f-1', fileName: base.fileName, status: 'Completed', pageCount: pages.length, groupCount: base.groups.length, retryCount: 0, fileUrl: '', error: null }],
    pages,
  };
}

/** /bulk-jobs — class answer-sheet PDFs split, OCR'd (TrOCR) and grouped per student. */
export const bulkProcessingApi = {
  currentJob: () => request<BulkJob>(() => currentBulkJob, () => apiClient.get('/bulk-jobs/current')),

  history: () => request<BulkJobSummary[]>(() => bulkJobHistory, () => apiClient.get('/bulk-jobs')),

  /** Dashboard metrics + recent jobs for the staff/teacher processing view. */
  overview: () => request<BulkOverview>(() => mockOverview(), () => apiClient.get('/bulk-jobs/overview'), 350),

  /** Examinations (non-draft) that answer sheets may be uploaded against. */
  assessments: () => request<BulkAssessmentOption[]>(() => mockAssessments, () => apiClient.get('/bulk-jobs/assessments'), 300),

  /** Class roster staff may map sheets to (optionally scoped to an examination). */
  students: (assessmentId?: string) =>
    request<BulkStudentOption[]>(
      () => students.map((s) => ({ id: s.id, rollNo: s.rollNo, name: s.name, email: s.email, division: s.division, program: s.program })),
      () => apiClient.get('/bulk-jobs/students', { params: { assessmentId } }),
      300
    ),

  /** Full job detail: files, pages, OCR transcripts and grouping. */
  jobDetail: (id: string) => request<BulkJobDetail>(() => mockJobDetail(id), () => apiClient.get(`/bulk-jobs/${id}`), 350),

  /** Flat page list for the grouping-correction UI. */
  pages: (id: string) => request<BulkPage[]>(() => mockJobDetail(id).pages, () => apiClient.get(`/bulk-jobs/${id}/pages`)),

  upload: async (file: File, onProgress: (percent: number) => void, assessmentId?: string): Promise<void> => {
    if (USE_MOCKS) return simulateUpload(onProgress, 2600);
    const form = new FormData();
    form.append('file', file);
    if (assessmentId) form.append('assessmentId', assessmentId);
    await apiClient.post('/bulk-jobs', form, {
      // Axios needs multipart/form-data here; otherwise the instance-wide JSON
      // default would make it JSON-stringify the FormData. The browser then adds
      // the multipart boundary.
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => onProgress(Math.round(((e.loaded ?? 0) / (e.total ?? 1)) * 100)),
    });
  },

  /** Creates a fresh job record for an uploaded file (demo: starts at 0 pages processed). */
  startJob: (fileName: string, sizeBytes: number, assessmentTitle: string) =>
  request<BulkJob>(
    () => ({
      ...currentBulkJob,
      id: `job-${Date.now().toString(36)}`,
      fileName,
      fileSizeMB: Math.round((sizeBytes / (1024 * 1024)) * 10) / 10,
      assessmentTitle,
      uploadedAt: new Date().toISOString(),
      processedPages: 0,
      studentsIdentified: 0,
      needsReview: 0,
      failedPages: 0,
      groups: [],
    }),
    () => apiClient.get('/bulk-jobs/current'),
    400
  ),

  /** (Re)run OCR + roll-number detection on a job. */
  process: (id: string) => request(() => ({ jobId: id }), () => apiClient.post(`/bulk-jobs/${id}/process`), 1500),

  /** Re-group stored pages without re-running OCR. */
  regroup: (id: string) => request(() => ({ jobId: id }), () => apiClient.post(`/bulk-jobs/${id}/regroup`), 900),

  /** Manually assign a set of pages to a student. */
  assignPages: (id: string, studentId: string, pageIds: string[]) =>
    request(() => ({ jobId: id, studentId, pageIds }), () => apiClient.post(`/bulk-jobs/${id}/assign-pages`, { studentId, pageIds }), 700),

  exceptions: () => request<ReviewException[]>(() => mockExceptions, () => apiClient.get('/bulk-jobs/exceptions')),

  resolveException: (id: string, resolution: string, studentId?: string) =>
  request<ReviewException>(
    () => {
      const found = mockExceptions.find((e) => e.id === id);
      if (!found) throw new Error('Exception not found.');
      const student = students.find((s) => s.id === studentId);
      found.resolved = true;
      found.resolution = student ? `${resolution} → ${student.rollNo} · ${student.name}` : resolution;
      return found;
    },
    () => apiClient.post(`/bulk-jobs/exceptions/${id}/resolve`, { resolution, studentId }),
    700
    ),
};
