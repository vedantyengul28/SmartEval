import type { Question, QuestionType } from './assessment';

export type EvaluationStatus =
'Submitted' |
'Processing' |
'AI Evaluated' |
'Needs Review' |
'Approved' |
'Published' |
'Failed';

export interface Submission {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  subject: string;
  questionId: string;
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  studentId: string;
  studentName: string;
  rollNo: string;
  submittedAt: string;
  status: EvaluationStatus;
  maxMarks: number;
  aiScore?: number;
  finalScore?: number;
  confidence?: number;
  answerText?: string;
  code?: string;
  language?: string;
  scanPages?: string[];
  ocrText?: string;
  ocrConfidence?: number;
}

export interface RubricScore {
  criterionId: string;
  criteria: string;
  maxMarks: number;
  score: number;
  comment: string;
}

export interface TestResult {
  id: string;
  label: string;
  passed: boolean;
  runtimeMs: number;
  hidden?: boolean;
}

export interface AIEvaluation {
  submissionId: string;
  suggestedMarks: number;
  maxMarks: number;
  confidence: number;
  similarity: number;
  matchedConcepts: string[];
  missingConcepts: string[];
  feedback: string;
  rubric: RubricScore[];
  model: string;
  evaluatedAt: string;
  testResults?: TestResult[];
}

export interface TeacherReview {
  finalMarks: number;
  feedback: string;
  comments: string;
  reviewedBy: string;
  reviewedAt: string;
  acceptedAI: boolean;
}

export interface EvaluationPage {
  id: string;
  pageNumber: number;
  questionId: string | null;
  ocrText: string;
  ocrConfidence: number;
  status: string;
  fileName: string;
}

export interface AssessmentQuestionRef {
  id: string;
  number: number;
  text: string;
}

export interface EvaluationDetail {
  submission: Submission;
  question: Question;
  evaluation: AIEvaluation | null;
  review: TeacherReview | null;
  queue: {position: number;total: number;prevId: string | null;nextId: string | null;};
  /** Scanned pages of an offline answer sheet (empty for online answers). */
  pages?: EvaluationPage[];
  /** Every question of the assessment, for correcting the page→question mapping. */
  assessmentQuestions?: AssessmentQuestionRef[];
}

export interface ReviewPayload {
  finalMarks: number;
  feedback: string;
  comments: string;
  acceptedAI: boolean;
}

export interface SubmissionFilters {
  search?: string;
  status?: EvaluationStatus | 'All';
  assessmentId?: string;
  type?: QuestionType | 'All';
  studentId?: string;
}

export interface ResultRecord {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  assessmentId: string;
  assessmentTitle: string;
  marks: number;
  maxMarks: number;
  status: EvaluationStatus;
  reviewedBy: string | null;
  date: string;
}

export interface ResultFilters {
  assessmentId?: string;
  search?: string;
  status?: EvaluationStatus | 'All';
  range?: '7d' | '30d' | 'all';
}

export interface QuestionResult {
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  maxMarks: number;
  aiSuggested: number;
  teacherFinal: number;
  feedback: string;
  teacherComment?: string;
  matchedConcepts: string[];
  missingConcepts: string[];
}

export interface StudentResult {
  assessmentId: string;
  assessmentTitle: string;
  subject: string;
  score: number;
  maxMarks: number;
  status: EvaluationStatus;
  approvedBy: string;
  approvedAt: string;
  classAverage: number;
  questions: QuestionResult[];
}

export interface RunCodeResult {
  results: TestResult[];
  stdout: string;
  simulated: boolean;
}