export type AssessmentStatus = 'Draft' | 'Active' | 'Processing' | 'Completed' | 'Published';

export type QuestionType = 'text' | 'handwritten' | 'programming';

export interface RubricCriterion {
  id: string;
  criteria: string;
  marks: number;
}

export interface TestCase {
  id: string;
  label: string;
  input: string;
  expectedOutput: string;
  hidden?: boolean;
}

export interface Question {
  id: string;
  assessmentId: string;
  number: number;
  text: string;
  type: QuestionType;
  maxMarks: number;
  modelAnswer: string;
  expectedConcepts: string[];
  keywords: string[];
  rubric: RubricCriterion[];
  language?: string;
  starterCode?: string;
  testCases?: TestCase[];
}

export interface QuestionWithAssessment extends Question {
  assessmentTitle: string;
  subject: string;
}

export interface Assessment {
  id: string;
  title: string;
  subject: string;
  description: string;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  students: number;
  submissions: number;
  evaluated: number;
  status: AssessmentStatus;
  updatedAt: string;
  dueDate: string;
}

export interface QuestionDraft {
  id: string;
  text: string;
  type: QuestionType;
  maxMarks: number;
  modelAnswer: string;
  expectedConcepts: string[];
  keywords: string[];
  rubric: RubricCriterion[];
}

export interface AssessmentDraft {
  title: string;
  subject: string;
  description: string;
  durationMinutes: number;
  totalMarks: number;
  questions: QuestionDraft[];
}

export type AssessmentSort = 'updated' | 'name' | 'progress';

export interface AssessmentFilters {
  search?: string;
  subject?: string;
  status?: AssessmentStatus | 'All';
  sort?: AssessmentSort;
}

export interface EnrolledStudent {
  id: string;
  name: string;
  rollNo: string;
  email: string;
  division: string;
  program: string;
  submitted: boolean;
}

export type StudentAssessmentStatus =
'Upcoming' |
'In Progress' |
'Submitted' |
'Evaluating' |
'Result Published';

export interface StudentAssessment {
  assessmentId: string;
  title: string;
  subject: string;
  dueDate: string;
  status: StudentAssessmentStatus;
  answered: number;
  totalQuestions: number;
  maxMarks: number;
  submittedAt?: string;
  score?: number;
}