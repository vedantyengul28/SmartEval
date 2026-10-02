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

export type ExceptionType =
'Student Identification Failed' |
'Missing Roll Number' |
'Invalid Student ID' |
'Unreadable Handwriting' |
'OCR Failure' |
'Processing Failure';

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