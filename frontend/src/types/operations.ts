import type { UserRole } from './user';

export type StageStatus = 'complete' | 'active' | 'pending';

export interface BulkStage {
  id: string;
  label: string;
  detail: string;
  /** Overall job progress (0–100) at which this stage is considered complete. */
  completeAt: number;
}

export type GroupStatus = 'Completed' | 'Manual Review' | 'Processing' | 'Failed';

export interface BulkStudentGroup {
  rollNo: string;
  studentName: string;
  pages: string;
  ocrConfidence: number;
  evaluation: string;
  status: GroupStatus;
}

export interface BulkJob {
  id: string;
  fileName: string;
  fileSizeMB: number;
  assessmentTitle: string;
  questionLabel: string;
  uploadedAt: string;
  totalPages: number;
  processedPages: number;
  studentsIdentified: number;
  needsReview: number;
  failedPages: number;
  groups: BulkStudentGroup[];
}

export interface BulkJobSummary {
  id: string;
  fileName: string;
  assessmentTitle: string;
  uploadedAt: string;
  totalPages: number;
  status: 'Completed' | 'Processing' | 'Failed';
}

/* ------------------------------------------- bulk processing (offline mode) */

export type BulkPageStatus = 'Pending' | 'Processing' | 'Completed' | 'Needs Review' | 'Failed';

/** One rasterised scanned page with its OCR transcript and student match. */
export interface BulkPage {
  id: string;
  fileId: string;
  fileName: string;
  pageNumber: number;
  ocrText: string;
  /** 0–1 model confidence for the page transcript. */
  ocrConfidence: number;
  detectedRollNo: string | null;
  status: BulkPageStatus;
  matchedStudentId: string | null;
  studentName: string | null;
  rollNo: string | null;
  submissionId: string | null;
  groupKey: string | null;
  /** The question this page was linked to during question-mapping, if any. */
  questionId: string | null;
  error: string | null;
  /** Backend streaming route for the page image (auth required). */
  imageUrl: string;
}

export interface BulkJobFile {
  id: string;
  fileName: string;
  status: string;
  pageCount: number;
  groupCount: number;
  retryCount: number;
  fileUrl: string;
  error: string | null;
}

/** Full job detail: files, pages and aggregate counters. */
export interface BulkJobDetail {
  id: string;
  fileName: string;
  assessmentId: string | null;
  assessmentTitle: string;
  status: string;
  ocrStatus: string;
  uploadedAt: string;
  totalPages: number;
  processedPages: number;
  studentsIdentified: number;
  needsReview: number;
  failedPages: number;
  files: BulkJobFile[];
  pages: BulkPage[];
}

export interface BulkMetrics {
  totalFiles: number;
  totalPages: number;
  pagesGrouped: number;
  groupedSheets: number;
  studentsIdentified: number;
  pending: number;
  failed: number;
  missingRolls: number;
  unidentified: number;
  manualCorrections: number;
}

export interface BulkOverviewJob {
  id: string;
  fileName: string;
  assessmentTitle: string;
  status: string;
  ocrStatus: string;
  totalPages: number;
  processedPages: number;
  studentsIdentified: number;
  needsReview: number;
  failedPages: number;
  uploadedAt: string;
}

export interface BulkOverview {
  metrics: BulkMetrics;
  jobs: BulkOverviewJob[];
}

export interface BulkAssessmentOption {
  id: string;
  title: string;
  subject: string;
  mode: 'online' | 'offline';
  status: string;
  totalMarks: number;
  questionCount: number;
}

/** Class-roster entry staff may map an answer sheet to. */
export interface BulkStudentOption {
  id: string;
  rollNo: string;
  name: string;
  email: string;
  division: string;
  program: string;
}

export type ExceptionType =
'Student Identification Failed' |
'Missing Roll Number' |
'Invalid Student ID' |
'Unreadable Handwriting' |
'OCR Failure' |
  'Processing Failure' |
  'Question Mapping Failed';

export interface ReviewException {
  id: string;
  type: ExceptionType;
  fileName: string;
  page: number;
  scanUrl: string;
  detectedRollNo: string | null;
  confidence: number;
  problem: string;
  detectedText: string;
  suggestedStudentId: string | null;
  severity: 'high' | 'medium' | 'low';
  createdAt: string;
  resolved: boolean;
  resolution?: string;
}

export type NotificationType = 'review' | 'success' | 'info' | 'error';

export interface AppNotification {
  id: string;
  audience: UserRole;
  title: string;
  description: string;
  type: NotificationType;
  createdAt: string;
  read: boolean;
  href: string;
}

export type ActivityType = 'ai' | 'edit' | 'publish' | 'submission';

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  detail: string;
  createdAt: string;
}

export type SearchCategory = 'Student' | 'Assessment' | 'Question' | 'Submission';

export interface SearchResult {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle: string;
  href: string;
}

export interface ActivityPoint {
  date: string;
  aiEvaluated: number;
  teacherReviewed: number;
  approved: number;
}

export interface TeacherStats {
  activeAssessments: number;
  activeTrend: string;
  pendingEvaluations: number;
  pendingTrend: string;
  aiEvaluated: number;
  aiTrend: string;
  approvedResults: number;
  approvedTrend: string;
}

export interface AnalyticsData {
  summary: {averageScore: number;agreementRate: number;averageAdjustment: number;completionRate: number;};
  averageScores: {assessment: string;average: number;highest: number;}[];
  questionPerformance: {label: string;question: string;average: number;}[];
  statusDistribution: {status: string;value: number;}[];
  adjustments: {delta: string;count: number;}[];
  completion: {assessment: string;submitted: number;pending: number;}[];
  missingConcepts: {concept: string;question: string;count: number;total: number;}[];
}