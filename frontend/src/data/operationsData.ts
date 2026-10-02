/** Demo data for bulk processing, manual review, dashboard and analytics. */
import type {
  ActivityPoint,
  AnalyticsData,
  BulkJob,
  BulkJobSummary,
  BulkStage,
  ReviewException,
  TeacherStats } from
'../types/operations';
import { SCAN_IMAGES } from './mockData';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const bulkStages: BulkStage[] = [
{ id: 'upload', label: 'PDF uploaded', detail: 'File received and checksum verified', completeAt: 0 },
{ id: 'extract', label: 'Pages extracted', detail: 'Pages split and de-skewed', completeAt: 12 },
{ id: 'roll', label: 'Roll numbers detected', detail: 'Header region scanned on every page', completeAt: 30 },
{ id: 'group', label: 'Student sheets grouped', detail: 'Consecutive pages mapped to students', completeAt: 45 },
{ id: 'ocr', label: 'OCR processing', detail: 'TrOCR handwriting recognition', completeAt: 72 },
{ id: 'ai', label: 'AI evaluation', detail: 'SBERT semantic scoring against the rubric', completeAt: 99 },
{ id: 'ready', label: 'Ready for review', detail: 'Suggestions waiting for teacher approval', completeAt: 100 }];


export const currentBulkJob: BulkJob = {
  id: 'job-104',
  fileName: 'Class_AnswerSheets.pdf',
  fileSizeMB: 84.2,
  assessmentTitle: 'DBMS Internal Assessment',
  questionLabel: 'Q2 · Three-schema architecture',
  uploadedAt: ago(14),
  totalPages: 100,
  processedPages: 75,
  studentsIdentified: 22,
  needsReview: 3,
  failedPages: 1,
  groups: [
  { rollNo: '220101', studentName: 'Aarav Shah', pages: '1–4', ocrConfidence: 96, evaluation: '8.5 / 10', status: 'Completed' },
  { rollNo: '220102', studentName: 'Priya Patil', pages: '5–7', ocrConfidence: 62, evaluation: 'Waiting on mapping', status: 'Manual Review' },
  { rollNo: '220103', studentName: 'Rohan Joshi', pages: '8–10', ocrConfidence: 94, evaluation: '6.5 / 10', status: 'Completed' },
  { rollNo: '220104', studentName: 'Rahul Patil', pages: '11–14', ocrConfidence: 91, evaluation: '7 / 10', status: 'Completed' },
  { rollNo: '220105', studentName: 'Sneha Desai', pages: '15–18', ocrConfidence: 89, evaluation: '8 / 10', status: 'Completed' },
  { rollNo: '220106', studentName: 'Aditya Deshmukh', pages: '19–21', ocrConfidence: 84, evaluation: '5 / 10', status: 'Completed' },
  { rollNo: '220107', studentName: 'Isha Mehta', pages: '22–25', ocrConfidence: 97, evaluation: '9 / 10', status: 'Completed' },
  { rollNo: '220108', studentName: 'Karan Nair', pages: '26–28', ocrConfidence: 38, evaluation: 'Unreadable', status: 'Failed' },
  { rollNo: '220109', studentName: 'Ananya Iyer', pages: '29–32', ocrConfidence: 95, evaluation: 'Scoring…', status: 'Processing' },
  { rollNo: '220110', studentName: 'Vikram Rao', pages: '33–35', ocrConfidence: 88, evaluation: 'Scoring…', status: 'Processing' }]

};

export const bulkJobHistory: BulkJobSummary[] = [
{ id: 'job-103', fileName: 'SE_CaseStudy_DivA.pdf', assessmentTitle: 'Software Engineering Case Study', uploadedAt: ago(80), totalPages: 192, status: 'Completed' },
{ id: 'job-102', fileName: 'DS_Hashing_Scans.pdf', assessmentTitle: 'Data Structures Evaluation', uploadedAt: ago(3 * 24 * 60), totalPages: 124, status: 'Completed' },
{ id: 'job-101', fileName: 'TOC_UnitTest_batch2.pdf', assessmentTitle: 'Theory of Computation Unit Test', uploadedAt: ago(7 * 24 * 60), totalPages: 18, status: 'Failed' }];


export const reviewExceptions: ReviewException[] = [
{ id: 'e1', type: 'Student Identification Failed', fileName: 'SE_CaseStudy_DivA.pdf', page: 41, scanUrl: SCAN_IMAGES.unclearRoll, detectedRollNo: '220145', confidence: 62, problem: 'OCR confidence below threshold.', detectedText: 'Roll No: 2201?5\nName: S. Desai\nSubject: Software Engg.', suggestedStudentId: 'st5', severity: 'high', createdAt: ago(9), resolved: false },
{ id: 'e2', type: 'Missing Roll Number', fileName: 'Class_AnswerSheets.pdf', page: 6, scanUrl: SCAN_IMAGES.threeSchema, detectedRollNo: null, confidence: 0, problem: 'No roll number field found in the page header — likely a continuation sheet.', detectedText: '…continued from previous page\nMapping between levels gives data independence.', suggestedStudentId: 'st2', severity: 'medium', createdAt: ago(11), resolved: false },
{ id: 'e3', type: 'Invalid Student ID', fileName: 'Class_AnswerSheets.pdf', page: 58, scanUrl: SCAN_IMAGES.threeSchema, detectedRollNo: '220199', confidence: 91, problem: 'Roll number 220199 does not exist in the TE-A / TE-B class roster.', detectedText: 'Roll No: 220199\nSubject: DBMS', suggestedStudentId: null, severity: 'high', createdAt: ago(12), resolved: false },
{ id: 'e4', type: 'Unreadable Handwriting', fileName: 'Class_AnswerSheets.pdf', page: 67, scanUrl: SCAN_IMAGES.unclearRoll, detectedRollNo: '220108', confidence: 38, problem: 'Legibility score 0.38 is below the 0.60 evaluation threshold.', detectedText: 'Th… sch…ma arch… ex…rnal lev…', suggestedStudentId: 'st8', severity: 'medium', createdAt: ago(13), resolved: false },
{ id: 'e5', type: 'OCR Failure', fileName: 'Class_AnswerSheets.pdf', page: 73, scanUrl: SCAN_IMAGES.unclearRoll, detectedRollNo: null, confidence: 0, problem: 'Page is skewed beyond 25°; text extraction returned no output.', detectedText: '', suggestedStudentId: null, severity: 'high', createdAt: ago(13), resolved: false },
{ id: 'e6', type: 'Processing Failure', fileName: 'SE_CaseStudy_DivA.pdf', page: 88, scanUrl: SCAN_IMAGES.threeSchema, detectedRollNo: '220111', confidence: 97, problem: 'AI evaluation timed out after 3 retries.', detectedText: 'Roll No: 220111\nActors: Customer, Restaurant, Delivery Partner…', suggestedStudentId: 'st11', severity: 'low', createdAt: ago(70), resolved: false }];


export const teacherStats: TeacherStats = {
  activeAssessments: 4,
  activeTrend: '+1 this week',
  pendingEvaluations: 24,
  pendingTrend: '+8 today',
  aiEvaluated: 186,
  aiTrend: '+42 this week',
  approvedResults: 142,
  approvedTrend: '+18 today'
};

export const evaluationActivity: ActivityPoint[] = Array.from({ length: 30 }, (_, i) => {
  const date = new Date(Date.now() - (29 - i) * 86_400_000);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const base = 26 + Math.sin(i / 3) * 7 + i % 5 * 2.5 + (i > 21 ? 12 : 0);
  const aiEvaluated = Math.max(4, Math.round(weekend ? base * 0.35 : base));
  const teacherReviewed = Math.round(aiEvaluated * (0.66 + i % 4 * 0.06));
  const approved = Math.round(teacherReviewed * 0.87);
  return { date: date.toISOString(), aiEvaluated, teacherReviewed, approved };
});

export const analytics: AnalyticsData = {
  summary: { averageScore: 73.4, agreementRate: 67, averageAdjustment: -0.21, completionRate: 88 },
  averageScores: [
  { assessment: 'DBMS IA', average: 72, highest: 96 },
  { assessment: 'OS Quiz', average: 78, highest: 100 },
  { assessment: 'Java', average: 69, highest: 95 },
  { assessment: 'DS Eval', average: 74, highest: 93 },
  { assessment: 'SE Case', average: 81, highest: 97 },
  { assessment: 'ToC Test', average: 66, highest: 90 }],

  questionPerformance: [
  { label: 'DBMS Q3', question: 'DELETE vs TRUNCATE vs DROP', average: 82 },
  { label: 'OS Q1', question: 'Deadlock conditions', average: 80 },
  { label: 'Java Q1', question: 'Abstract class vs interface', average: 75 },
  { label: 'DBMS Q1', question: 'Normalization', average: 71 },
  { label: 'Java Q3', question: 'Palindrome program', average: 68 },
  { label: 'DBMS Q2', question: 'Three-schema architecture', average: 64 }],

  statusDistribution: [
  { status: 'Published', value: 186 },
  { status: 'Approved', value: 142 },
  { status: 'AI Evaluated', value: 37 },
  { status: 'Needs Review', value: 24 },
  { status: 'Processing', value: 12 },
  { status: 'Failed', value: 3 }],

  adjustments: [
  { delta: '−2', count: 4 },
  { delta: '−1.5', count: 6 },
  { delta: '−1', count: 15 },
  { delta: '−0.5', count: 38 },
  { delta: '0', count: 214 },
  { delta: '+0.5', count: 29 },
  { delta: '+1', count: 11 },
  { delta: '+1.5', count: 3 }],

  completion: [
  { assessment: 'DBMS IA', submitted: 58, pending: 6 },
  { assessment: 'OS Quiz', submitted: 64, pending: 0 },
  { assessment: 'Java', submitted: 31, pending: 33 },
  { assessment: 'DS Eval', submitted: 62, pending: 0 },
  { assessment: 'SE Case', submitted: 48, pending: 16 }],

  missingConcepts: [
  { concept: '3NF — transitive dependency', question: 'DBMS Q1 · Normalization', count: 31, total: 58 },
  { concept: 'Logical vs physical data independence', question: 'DBMS Q2 · Three-schema', count: 27, total: 58 },
  { concept: 'Null input handling', question: 'Java Q3 · Palindrome', count: 19, total: 31 },
  { concept: 'Rollback behaviour of TRUNCATE', question: 'DBMS Q3 · SQL commands', count: 14, total: 58 },
  { concept: 'Hold and wait condition', question: 'OS Q1 · Deadlocks', count: 9, total: 64 }]

};