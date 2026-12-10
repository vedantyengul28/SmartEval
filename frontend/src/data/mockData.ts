/**
 * Centralised demo data. Everything the UI shows in demo mode comes from
 * here (and data/operationsData.ts) via the API service modules — components
 * never import this file directly.
 */
import type { Assessment, Question, StudentAssessment } from '../types/assessment';
import type {
  AIEvaluation,
  ResultRecord,
  StudentResult,
  Submission,
  TeacherReview } from
'../types/evaluation';
import type { ActivityItem, AppNotification } from '../types/operations';
import type { Student, User } from '../types/user';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const ahead = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const HOUR = 60;
const DAY = 24 * HOUR;

export const SCAN_IMAGES = {
  threeSchema: "/f639d47d-d3b0-4c0e-8e1a-29eafe2da233.jpg",
  unclearRoll: "/1fa6620f-f6ee-4261-8143-eeb85f460bf0.jpg"
};

/* ------------------------------------------------------------------ users */

export const demoUsers: Record<'teacher' | 'student' | 'staff' | 'admin', User> = {
  teacher: {
    id: 't1',
    name: 'Dr.P.P.Patil',
    email: 'pppatil@sgmail.com',
    role: 'teacher',
    initials: 'MK',
    title: 'Associate Professor',
    department: 'Computer Engineering'
  },
  student: {
    id: 'st5',
    name: 'Vedant Yengul',
    email: 'vedanty@gmail.com',
    role: 'student',
    initials: 'SD',
    rollNo: '220105',
    program: 'B.E. Computer Engineering',
    division: 'TE-A'
  },
  staff: {
    id: 'stf1',
    name: 'Sunil Kadam',
    email: 'sunil.kadam@smarteval.edu',
    role: 'staff',
    initials: 'SK',
    title: 'Examination Staff',
    department: 'Examination Cell'
  },
  admin: {
    id: 'ad1',
    name: 'System Administrator',
    email: 'admin@smarteval.edu',
    role: 'admin',
    initials: 'SA',
    title: 'Administrator',
    department: 'IT Services'
  }
};

const program = 'B.E. Computer Engineering';
export const students: Student[] = [
{ id: 'st1', name: 'Aarav Shah', rollNo: '220101', email: 'aarav.shah@smarteval.edu', division: 'TE-A', program, averageScore: 84, submissions: 12, pendingReviews: 0 },
{ id: 'st2', name: 'Priya Patil', rollNo: '220102', email: 'priya.patil@smarteval.edu', division: 'TE-A', program, averageScore: 71, submissions: 11, pendingReviews: 1 },
{ id: 'st3', name: 'Rohan Joshi', rollNo: '220103', email: 'rohan.joshi@smarteval.edu', division: 'TE-A', program, averageScore: 78, submissions: 12, pendingReviews: 1 },
{ id: 'st4', name: 'Rahul Patil', rollNo: '220104', email: 'rahul.patil@smarteval.edu', division: 'TE-A', program, averageScore: 74, submissions: 12, pendingReviews: 1 },
{ id: 'st5', name: 'Sneha Desai', rollNo: '220105', email: 'sneha.desai@smarteval.edu', division: 'TE-A', program, averageScore: 81, submissions: 12, pendingReviews: 0 },
{ id: 'st6', name: 'Aditya Deshmukh', rollNo: '220106', email: 'aditya.deshmukh@smarteval.edu', division: 'TE-A', program, averageScore: 58, submissions: 10, pendingReviews: 1 },
{ id: 'st7', name: 'Isha Mehta', rollNo: '220107', email: 'isha.mehta@smarteval.edu', division: 'TE-B', program, averageScore: 88, submissions: 12, pendingReviews: 0 },
{ id: 'st8', name: 'Karan Nair', rollNo: '220108', email: 'karan.nair@smarteval.edu', division: 'TE-B', program, averageScore: 66, submissions: 11, pendingReviews: 1 },
{ id: 'st9', name: 'Ananya Iyer', rollNo: '220109', email: 'ananya.iyer@smarteval.edu', division: 'TE-B', program, averageScore: 91, submissions: 12, pendingReviews: 0 },
{ id: 'st10', name: 'Vikram Rao', rollNo: '220110', email: 'vikram.rao@smarteval.edu', division: 'TE-B', program, averageScore: 69, submissions: 12, pendingReviews: 1 },
{ id: 'st11', name: 'Neha Gupta', rollNo: '220111', email: 'neha.gupta@smarteval.edu', division: 'TE-B', program, averageScore: 76, submissions: 12, pendingReviews: 0 },
{ id: 'st12', name: 'Omkar Pawar', rollNo: '220112', email: 'omkar.pawar@smarteval.edu', division: 'TE-B', program, averageScore: 63, submissions: 9, pendingReviews: 0 }];


/* ------------------------------------------------------------ assessments */

export const assessments: Assessment[] = [
{ id: 'a1', title: 'DBMS Internal Assessment', subject: 'Database Management Systems', description: 'Unit 3 & 4 — normalization, three-schema architecture and SQL commands.', durationMinutes: 60, totalMarks: 25, questionCount: 3, students: 64, submissions: 58, evaluated: 41, status: 'Active', updatedAt: ago(45), dueDate: ago(2 * DAY) },
{ id: 'a2', title: 'Operating Systems Quiz', subject: 'Operating Systems', description: 'Process scheduling, deadlocks and memory management.', durationMinutes: 30, totalMarks: 10, questionCount: 2, students: 64, submissions: 64, evaluated: 64, status: 'Completed', updatedAt: ago(20 * HOUR), dueDate: ago(5 * DAY) },
{ id: 'a3', title: 'Java Programming Assessment', subject: 'Object Oriented Programming', description: 'Core Java concepts with a hands-on programming task.', durationMinutes: 90, totalMarks: 20, questionCount: 3, students: 64, submissions: 31, evaluated: 12, status: 'Active', updatedAt: ago(3 * HOUR), dueDate: ahead(3) },
{ id: 'a4', title: 'Data Structures Evaluation', subject: 'Data Structures', description: 'Balanced trees, graph traversal and hashing.', durationMinutes: 60, totalMarks: 30, questionCount: 3, students: 62, submissions: 62, evaluated: 62, status: 'Published', updatedAt: ago(2 * DAY), dueDate: ago(9 * DAY) },
{ id: 'a5', title: 'Computer Networks Mid-Term', subject: 'Computer Networks', description: 'OSI model, TCP/IP and routing algorithms.', durationMinutes: 90, totalMarks: 40, questionCount: 5, students: 64, submissions: 0, evaluated: 0, status: 'Draft', updatedAt: ago(6 * HOUR), dueDate: ahead(14) },
{ id: 'a6', title: 'Software Engineering Case Study', subject: 'Software Engineering', description: 'Requirement analysis and UML modelling for a delivery platform.', durationMinutes: 120, totalMarks: 20, questionCount: 1, students: 64, submissions: 48, evaluated: 26, status: 'Processing', updatedAt: ago(25), dueDate: ago(3 * DAY) },
{ id: 'a7', title: 'Theory of Computation Unit Test', subject: 'Theory of Computation', description: 'Finite automata, regular expressions and pumping lemma.', durationMinutes: 45, totalMarks: 20, questionCount: 4, students: 60, submissions: 60, evaluated: 60, status: 'Published', updatedAt: ago(6 * DAY), dueDate: ago(12 * DAY) },
{ id: 'a8', title: 'Compiler Design Quiz', subject: 'Compiler Design', description: 'Lexical analysis, parsing and syntax-directed translation.', durationMinutes: 30, totalMarks: 10, questionCount: 2, students: 64, submissions: 0, evaluated: 0, status: 'Active', updatedAt: ago(DAY), dueDate: ahead(6) }];


/* -------------------------------------------------------------- questions */

export const questions: Question[] = [
{
  id: 'q1', assessmentId: 'a1', number: 1, type: 'text', maxMarks: 10,
  text: 'Explain normalization. Describe 1NF, 2NF and 3NF with suitable examples.',
  modelAnswer:
  'Normalization is the process of organising data in a relational database to minimise redundancy and avoid insertion, update and deletion anomalies. Large relations are decomposed into smaller, well-structured relations using functional dependencies.\n\n1NF: every attribute holds atomic values and there are no repeating groups.\n2NF: the relation is in 1NF and every non-key attribute is fully functionally dependent on the whole primary key (no partial dependency).\n3NF: the relation is in 2NF and has no transitive dependency — non-key attributes depend only on the key.\n\nExample: a Student_Course table holding student name, course name and instructor is decomposed into Student, Course and Enrollment.',
  expectedConcepts: ['Normalization', 'Redundancy reduction', 'Update anomalies', 'Normal forms', 'Partial dependency', '3NF explanation', 'Example decomposition'],
  keywords: ['functional dependency', 'atomic', 'partial dependency', 'transitive dependency', 'primary key', 'anomaly'],
  rubric: [
  { id: 'r1', criteria: 'Definition of normalization', marks: 2 },
  { id: 'r2', criteria: 'Redundancy & anomalies', marks: 2 },
  { id: 'r3', criteria: '1NF and 2NF explanation', marks: 3 },
  { id: 'r4', criteria: '3NF explanation', marks: 2 },
  { id: 'r5', criteria: 'Worked example', marks: 1 }]

},
{
  id: 'q2', assessmentId: 'a1', number: 2, type: 'handwritten', maxMarks: 10,
  text: 'Draw and explain the three-schema architecture of a DBMS.',
  modelAnswer:
  'The three-schema architecture separates user applications from the physical database. External level: individual user views. Conceptual level: the logical structure of the entire database, maintained by the DBA. Internal level: physical storage structures and access paths. Mappings between levels provide logical data independence (conceptual changes without affecting views) and physical data independence (storage changes without affecting the conceptual schema).',
  expectedConcepts: ['External level', 'Conceptual level', 'Internal level', 'Diagram', 'Logical vs physical data independence', 'Examples per level'],
  keywords: ['view', 'logical structure', 'physical storage', 'mapping', 'data independence'],
  rubric: [
  { id: 'r1', criteria: 'Layer explanation', marks: 4 },
  { id: 'r2', criteria: 'Correct sequence', marks: 2 },
  { id: 'r3', criteria: 'Examples', marks: 2 },
  { id: 'r4', criteria: 'Diagram', marks: 2 }]

},
{
  id: 'q3', assessmentId: 'a1', number: 3, type: 'text', maxMarks: 5,
  text: 'Differentiate between DELETE, TRUNCATE and DROP commands in SQL.',
  modelAnswer:
  'DELETE is a DML command that removes selected rows using a WHERE clause and can be rolled back. TRUNCATE is a DDL command that removes all rows, resets storage and generally cannot be rolled back. DROP removes the table structure along with its data, indexes and constraints.',
  expectedConcepts: ['DELETE with WHERE', 'TRUNCATE removes all rows', 'DROP removes structure', 'Rollback behaviour'],
  keywords: ['DML', 'DDL', 'rollback', 'WHERE', 'schema'],
  rubric: [
  { id: 'r1', criteria: 'DELETE semantics', marks: 2 },
  { id: 'r2', criteria: 'TRUNCATE semantics', marks: 1 },
  { id: 'r3', criteria: 'DROP semantics', marks: 1 },
  { id: 'r4', criteria: 'Rollback behaviour', marks: 1 }]

},
{
  id: 'q4', assessmentId: 'a3', number: 1, type: 'text', maxMarks: 5,
  text: 'Explain the difference between an abstract class and an interface in Java. When would you choose one over the other?',
  modelAnswer:
  'An abstract class can hold state, constructors and both abstract and concrete methods; a class can extend only one. An interface defines a contract; since Java 8 it can contain default and static methods but no instance state, and a class can implement many. Choose an abstract class for closely related classes sharing code, an interface for capabilities shared across unrelated classes.',
  expectedConcepts: ['Single vs multiple inheritance', 'State and constructors', 'Default methods', 'Design choice'],
  keywords: ['extends', 'implements', 'default method', 'contract'],
  rubric: [
  { id: 'r1', criteria: 'Structural differences', marks: 3 },
  { id: 'r2', criteria: 'When to use which', marks: 2 }]

},
{
  id: 'q5', assessmentId: 'a3', number: 2, type: 'handwritten', maxMarks: 5,
  text: 'Draw a UML class diagram for a Library Management System showing Book, Member and Loan with their relationships.',
  modelAnswer: 'Book (isbn, title, author), Member (memberId, name), Loan (loanDate, dueDate) associating one Member to many Loans and one Book to many Loans over time, with correct multiplicities.',
  expectedConcepts: ['Classes with attributes', 'Associations', 'Multiplicity'],
  keywords: ['class', 'association', 'multiplicity', '1..*'],
  rubric: [
  { id: 'r1', criteria: 'Classes and attributes', marks: 2 },
  { id: 'r2', criteria: 'Relationships & multiplicity', marks: 3 }]

},
{
  id: 'q6', assessmentId: 'a3', number: 3, type: 'programming', maxMarks: 10, language: 'java',
  text: 'Write a method isPalindrome(String s) that returns true if the string is a palindrome, ignoring case and non-alphanumeric characters.',
  modelAnswer: 'Use two pointers from both ends, skip non-alphanumeric characters, compare characters case-insensitively, and return false on the first mismatch. O(n) time, O(1) extra space.',
  expectedConcepts: ['Two-pointer approach', 'Case-insensitive comparison', 'Skips non-alphanumeric', 'Handles empty string', 'Null input handling'],
  keywords: ['Character.isLetterOrDigit', 'toLowerCase', 'two pointers'],
  starterCode: 'public class Solution {\n    public static boolean isPalindrome(String s) {\n        // Write your solution here\n        return false;\n    }\n}\n',
  testCases: [
  { id: 'tc1', label: 'Mixed punctuation', input: '"A man, a plan, a canal: Panama"', expectedOutput: 'true' },
  { id: 'tc2', label: 'Not a palindrome', input: '"race a car"', expectedOutput: 'false' },
  { id: 'tc3', label: 'Empty string', input: '""', expectedOutput: 'true' },
  { id: 'tc4', label: 'Hidden case 1', input: 'hidden', expectedOutput: 'hidden', hidden: true },
  { id: 'tc5', label: 'Hidden case 2', input: 'hidden', expectedOutput: 'hidden', hidden: true }],

  rubric: [
  { id: 'r1', criteria: 'Correctness (test cases)', marks: 6 },
  { id: 'r2', criteria: 'Approach & efficiency', marks: 2 },
  { id: 'r3', criteria: 'Edge cases', marks: 1 },
  { id: 'r4', criteria: 'Readability', marks: 1 }]

},
{
  id: 'q7', assessmentId: 'a2', number: 1, type: 'text', maxMarks: 5,
  text: 'State and explain the four necessary conditions for a deadlock.',
  modelAnswer: 'Mutual exclusion, hold and wait, no preemption and circular wait must all hold simultaneously for a deadlock to occur.',
  expectedConcepts: ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'],
  keywords: ['resource', 'process', 'wait-for graph'],
  rubric: [
  { id: 'r1', criteria: 'All four conditions named', marks: 2 },
  { id: 'r2', criteria: 'Explanation of each', marks: 3 }]

},
{
  id: 'q8', assessmentId: 'a2', number: 2, type: 'text', maxMarks: 5,
  text: 'Compare FCFS and Round Robin CPU scheduling with respect to waiting time and response time.',
  modelAnswer: 'FCFS is non-preemptive and suffers from the convoy effect; Round Robin is preemptive with a time quantum, giving better response time at the cost of context switches.',
  expectedConcepts: ['Preemption', 'Convoy effect', 'Time quantum', 'Response time trade-off'],
  keywords: ['quantum', 'context switch', 'waiting time'],
  rubric: [
  { id: 'r1', criteria: 'Correct comparison', marks: 3 },
  { id: 'r2', criteria: 'Trade-offs', marks: 2 }]

},
{
  id: 'q9', assessmentId: 'a4', number: 1, type: 'text', maxMarks: 10,
  text: 'Explain AVL tree rotations with an example of each imbalance case.',
  modelAnswer: 'LL, RR, LR and RL imbalances are corrected with single right, single left, left-right and right-left rotations respectively, restoring balance factors to −1, 0 or +1.',
  expectedConcepts: ['Balance factor', 'LL / RR rotations', 'LR / RL rotations', 'Worked example'],
  keywords: ['balance factor', 'rotation', 'height'],
  rubric: [
  { id: 'r1', criteria: 'Balance factor', marks: 2 },
  { id: 'r2', criteria: 'Rotation cases', marks: 6 },
  { id: 'r3', criteria: 'Example', marks: 2 }]

},
{
  id: 'q10', assessmentId: 'a6', number: 1, type: 'handwritten', maxMarks: 20,
  text: 'Prepare a use-case diagram and short description for an online food delivery system.',
  modelAnswer: 'Actors: Customer, Restaurant, Delivery Partner, Admin. Use cases include Browse Menu, Place Order, Make Payment, Track Delivery, Accept Order and Update Status, with include/extend relationships where appropriate.',
  expectedConcepts: ['Actors identified', 'Core use cases', 'Include / extend', 'System boundary'],
  keywords: ['actor', 'use case', 'include', 'extend', 'boundary'],
  rubric: [
  { id: 'r1', criteria: 'Actors', marks: 4 },
  { id: 'r2', criteria: 'Use cases', marks: 8 },
  { id: 'r3', criteria: 'Relationships', marks: 4 },
  { id: 'r4', criteria: 'Description', marks: 4 }]

}];


/* ------------------------------------------------------------ submissions */

const dbms = { assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', subject: 'Database Management Systems' };
const java = { assessmentId: 'a3', assessmentTitle: 'Java Programming Assessment', subject: 'Object Oriented Programming' };
const q1 = { questionId: 'q1', questionNumber: 1, questionText: questions[0].text, questionType: 'text' as const, maxMarks: 10 };
const q2 = { questionId: 'q2', questionNumber: 2, questionText: questions[1].text, questionType: 'handwritten' as const, maxMarks: 10 };
const q3 = { questionId: 'q3', questionNumber: 3, questionText: questions[2].text, questionType: 'text' as const, maxMarks: 5 };
const q6 = { questionId: 'q6', questionNumber: 3, questionText: questions[5].text, questionType: 'programming' as const, maxMarks: 10 };

export const submissions: Submission[] = [
{
  id: 's1', ...dbms, ...q1, studentId: 'st4', studentName: 'Rahul Patil', rollNo: '220104', submittedAt: ago(95), status: 'Needs Review', aiScore: 8, confidence: 0.86,
  answerText:
  'Normalization is a technique used in database design to organise data into tables so that redundancy is reduced and data stays consistent. When the same data is stored in many places it leads to update, insert and delete anomalies.\n\nFirst Normal Form (1NF): every column must contain atomic values and there should be no repeating groups. For example, a student having multiple phone numbers in one column violates 1NF.\n\nSecond Normal Form (2NF): the table must be in 1NF and all non-key attributes must depend on the whole primary key. If a table has a composite key (StudentID, CourseID) and CourseName depends only on CourseID, it is a partial dependency and the table should be split.\n\nThird Normal Form (3NF): the table should be in 2NF and should not have any dependency between non-key columns.\n\nBy applying the normal forms step by step we get smaller tables like Student, Course and Enrollment which are easier to maintain.'
},
{
  id: 's2', ...dbms, ...q2, studentId: 'st3', studentName: 'Rohan Joshi', rollNo: '220103', submittedAt: ago(3 * HOUR), status: 'Needs Review', aiScore: 6.5, confidence: 0.74,
  scanPages: [SCAN_IMAGES.threeSchema], ocrConfidence: 0.94,
  ocrText:
  'Three Schema Architecture of DBMS\n\n1. External level (view level)\n- Represents the user\'s view of the database.\n- Contains specific views of data for different users/applications.\n- Hides the rest of the database.\n\n2. Conceptual level\n- Represents the overall logical structure of the database.\n- Describes what data is stored and the relationships among them.\n- Provides a global view of the database (DBA view).\n\n3. Internal level\n- Represents the physical storage structure and access paths.\n- Deals with how data is stored on disk, indexing, and data compression.\n- Lowest level of abstraction.\n\n[Diagram] External views → Conceptual schema → Internal schema → Database'
},
{
  id: 's3', ...java, ...q6, studentId: 'st1', studentName: 'Aarav Shah', rollNo: '220101', submittedAt: ago(5 * HOUR), status: 'AI Evaluated', aiScore: 9, confidence: 0.93, language: 'java',
  code:
  'public class Solution {\n    public static boolean isPalindrome(String s) {\n        int left = 0, right = s.length() - 1;\n        while (left < right) {\n            while (left < right && !Character.isLetterOrDigit(s.charAt(left))) left++;\n            while (left < right && !Character.isLetterOrDigit(s.charAt(right))) right--;\n            if (Character.toLowerCase(s.charAt(left)) != Character.toLowerCase(s.charAt(right))) {\n                return false;\n            }\n            left++;\n            right--;\n        }\n        return true;\n    }\n}\n'
},
{
  id: 's4', ...dbms, ...q1, studentId: 'st5', studentName: 'Sneha Desai', rollNo: '220105', submittedAt: ago(2 * DAY + 4 * HOUR), status: 'Published', aiScore: 8, finalScore: 7.5, confidence: 0.88,
  answerText:
  'Normalization organises a database into well-structured tables to remove redundancy and avoid anomalies during insert, update and delete operations.\n\n1NF: values in each column are atomic and there are no repeating groups.\n2NF: the table is in 1NF and no non-key attribute depends on part of a composite key.\n3NF: the table is in 2NF and non-key attributes should not depend on other non-key attributes.\n\nFor example, an Orders table can be split into Customer, Product and OrderDetails tables.'
},
{ id: 's5', ...dbms, ...q2, studentId: 'st2', studentName: 'Priya Patil', rollNo: '220102', submittedAt: ago(2 * HOUR), status: 'Processing', scanPages: [SCAN_IMAGES.unclearRoll], ocrConfidence: 0.62 },
{
  id: 's6', ...dbms, ...q1, studentId: 'st6', studentName: 'Aditya Deshmukh', rollNo: '220106', submittedAt: ago(4 * HOUR), status: 'Needs Review', aiScore: 4.5, confidence: 0.58,
  answerText:
  'Normalization means dividing tables into smaller tables. It is used to remove duplicate data.\n\n1NF - no duplicate rows.\n2NF - table should have primary key.\n3NF - all columns depend on primary key.\n\nNormalization makes the database fast.'
},
{ id: 's7', assessmentId: 'a2', assessmentTitle: 'Operating Systems Quiz', subject: 'Operating Systems', questionId: 'q7', questionNumber: 1, questionText: questions[6].text, questionType: 'text', maxMarks: 5, studentId: 'st7', studentName: 'Isha Mehta', rollNo: '220107', submittedAt: ago(5 * DAY), status: 'Published', aiScore: 5, finalScore: 5, confidence: 0.95, answerText: 'Mutual exclusion, hold and wait, no preemption and circular wait. All four must hold at the same time for a deadlock to occur…' },
{ id: 's8', ...dbms, ...q2, studentId: 'st8', studentName: 'Karan Nair', rollNo: '220108', submittedAt: ago(6 * HOUR), status: 'Failed', scanPages: [SCAN_IMAGES.unclearRoll], ocrConfidence: 0.38 },
{ id: 's9', ...dbms, ...q3, studentId: 'st9', studentName: 'Ananya Iyer', rollNo: '220109', submittedAt: ago(30), status: 'Submitted', answerText: 'DELETE removes specific rows using a WHERE clause and can be rolled back since it is a DML command. TRUNCATE removes all rows at once…' },
{
  id: 's10', ...java, ...q6, studentId: 'st10', studentName: 'Vikram Rao', rollNo: '220110', submittedAt: ago(110), status: 'Needs Review', aiScore: 7, confidence: 0.71, language: 'java',
  code:
  'public class Solution {\n    public static boolean isPalindrome(String s) {\n        String clean = s.toLowerCase();\n        String reversed = new StringBuilder(clean).reverse().toString();\n        return clean.equals(reversed);\n    }\n}\n'
},
{ id: 's11', ...dbms, ...q1, studentId: 'st11', studentName: 'Neha Gupta', rollNo: '220111', submittedAt: ago(DAY), status: 'Approved', aiScore: 9, finalScore: 9, confidence: 0.91, answerText: 'Normalization is the systematic decomposition of relations based on functional dependencies to eliminate redundancy and anomalies…' },
{ id: 's12', ...java, questionId: 'q4', questionNumber: 1, questionText: questions[3].text, questionType: 'text', maxMarks: 5, studentId: 'st12', studentName: 'Omkar Pawar', rollNo: '220112', submittedAt: ago(7 * HOUR), status: 'AI Evaluated', aiScore: 3.5, confidence: 0.82, answerText: 'An abstract class can have constructors and normal methods while an interface only has abstract methods. A class can implement many interfaces but extend only one abstract class.' },
{ id: 's13', ...dbms, ...q2, studentId: 'st5', studentName: 'Sneha Desai', rollNo: '220105', submittedAt: ago(2 * DAY + 4 * HOUR), status: 'Published', aiScore: 8, finalScore: 8, confidence: 0.84, scanPages: [SCAN_IMAGES.threeSchema], ocrConfidence: 0.92 },
{ id: 's14', ...dbms, ...q3, studentId: 'st5', studentName: 'Sneha Desai', rollNo: '220105', submittedAt: ago(2 * DAY + 4 * HOUR), status: 'Published', aiScore: 4, finalScore: 4, confidence: 0.9, answerText: 'DELETE is DML and removes rows matching a condition; TRUNCATE is DDL and removes all rows; DROP deletes the table itself.' }];


/* ----------------------------------------------------------- evaluations */

const MODEL = 'SBERT all-mpnet-base-v2 · rubric scorer v1.3';

export const aiEvaluations: Record<string, AIEvaluation> = {
  s1: {
    submissionId: 's1', suggestedMarks: 8, maxMarks: 10, confidence: 0.86, similarity: 0.82, model: MODEL, evaluatedAt: ago(80),
    matchedConcepts: ['Normalization', 'Redundancy reduction', 'Normal forms', 'Update anomalies', 'Partial dependency'],
    missingConcepts: ['3NF explanation'],
    feedback: 'Good understanding of normalization, but the explanation of 3NF is incomplete.',
    rubric: [
    { criterionId: 'r1', criteria: 'Definition of normalization', maxMarks: 2, score: 2, comment: 'Clear and accurate definition.' },
    { criterionId: 'r2', criteria: 'Redundancy & anomalies', maxMarks: 2, score: 2, comment: 'Names update, insert and delete anomalies.' },
    { criterionId: 'r3', criteria: '1NF and 2NF explanation', maxMarks: 3, score: 3, comment: 'Correct, with a relevant composite-key example.' },
    { criterionId: 'r4', criteria: '3NF explanation', maxMarks: 2, score: 0.5, comment: 'Does not mention transitive dependency.' },
    { criterionId: 'r5', criteria: 'Worked example', maxMarks: 1, score: 0.5, comment: 'Decomposition named but not illustrated.' }]

  },
  s2: {
    submissionId: 's2', suggestedMarks: 6.5, maxMarks: 10, confidence: 0.74, similarity: 0.71, model: `TrOCR-large-handwritten → ${MODEL}`, evaluatedAt: ago(2 * HOUR),
    matchedConcepts: ['External level', 'Conceptual level', 'Internal level', 'Diagram'],
    missingConcepts: ['Logical vs physical data independence', 'Examples per level'],
    feedback: 'All three levels are identified in the correct order and the diagram is clear. The answer does not explain mappings or data independence, and gives no concrete example for any level.',
    rubric: [
    { criterionId: 'r1', criteria: 'Layer explanation', maxMarks: 4, score: 3, comment: 'Accurate descriptions; mappings between levels are missing.' },
    { criterionId: 'r2', criteria: 'Correct sequence', maxMarks: 2, score: 2, comment: 'External → conceptual → internal, correct.' },
    { criterionId: 'r3', criteria: 'Examples', maxMarks: 2, score: 0, comment: 'No examples of user views or storage structures.' },
    { criterionId: 'r4', criteria: 'Diagram', maxMarks: 2, score: 1.5, comment: 'Clear stacking; mappings not labelled.' }]

  },
  s3: {
    submissionId: 's3', suggestedMarks: 9, maxMarks: 10, confidence: 0.93, similarity: 0.9, model: 'Judge0 test runner + code rubric scorer v1.1', evaluatedAt: ago(4 * HOUR),
    matchedConcepts: ['Two-pointer approach', 'Case-insensitive comparison', 'Skips non-alphanumeric', 'Handles empty string'],
    missingConcepts: ['Null input handling'],
    feedback: 'Efficient O(n) two-pointer solution that passes every test case. Guard against a null input to make it production-safe.',
    rubric: [
    { criterionId: 'r1', criteria: 'Correctness (test cases)', maxMarks: 6, score: 6, comment: '5 of 5 test cases passed.' },
    { criterionId: 'r2', criteria: 'Approach & efficiency', maxMarks: 2, score: 2, comment: 'O(n) time, O(1) space.' },
    { criterionId: 'r3', criteria: 'Edge cases', maxMarks: 1, score: 0.5, comment: 'Null input throws NullPointerException.' },
    { criterionId: 'r4', criteria: 'Readability', maxMarks: 1, score: 0.5, comment: 'Readable; inner loops could use a helper method.' }],

    testResults: [
    { id: 'tc1', label: 'Mixed punctuation', passed: true, runtimeMs: 3 },
    { id: 'tc2', label: 'Not a palindrome', passed: true, runtimeMs: 2 },
    { id: 'tc3', label: 'Empty string', passed: true, runtimeMs: 1 },
    { id: 'tc4', label: 'Hidden case 1', passed: true, runtimeMs: 2, hidden: true },
    { id: 'tc5', label: 'Hidden case 2', passed: true, runtimeMs: 2, hidden: true }]

  },
  s4: {
    submissionId: 's4', suggestedMarks: 8, maxMarks: 10, confidence: 0.88, similarity: 0.84, model: MODEL, evaluatedAt: ago(2 * DAY),
    matchedConcepts: ['Normalization', 'Redundancy reduction', 'Normal forms', 'Partial dependency', 'Example decomposition'],
    missingConcepts: ['3NF explanation'],
    feedback: 'Good understanding of normalization, but explanation of 3NF was incomplete.',
    rubric: [
    { criterionId: 'r1', criteria: 'Definition of normalization', maxMarks: 2, score: 2, comment: 'Accurate.' },
    { criterionId: 'r2', criteria: 'Redundancy & anomalies', maxMarks: 2, score: 2, comment: 'Anomalies mentioned.' },
    { criterionId: 'r3', criteria: '1NF and 2NF explanation', maxMarks: 3, score: 2.5, comment: '2NF stated without an example.' },
    { criterionId: 'r4', criteria: '3NF explanation', maxMarks: 2, score: 0.5, comment: 'Transitive dependency not named.' },
    { criterionId: 'r5', criteria: 'Worked example', maxMarks: 1, score: 1, comment: 'Orders decomposition is appropriate.' }]

  },
  s6: {
    submissionId: 's6', suggestedMarks: 4.5, maxMarks: 10, confidence: 0.58, similarity: 0.49, model: MODEL, evaluatedAt: ago(3 * HOUR),
    matchedConcepts: ['Normalization', 'Redundancy reduction'],
    missingConcepts: ['Update anomalies', 'Partial dependency', '3NF explanation', 'Example decomposition'],
    feedback: 'The purpose of normalization is identified, but the normal-form definitions are inaccurate (1NF is about atomic values, not duplicate rows) and no example is given.',
    rubric: [
    { criterionId: 'r1', criteria: 'Definition of normalization', maxMarks: 2, score: 1.5, comment: 'Partially correct.' },
    { criterionId: 'r2', criteria: 'Redundancy & anomalies', maxMarks: 2, score: 1, comment: 'Redundancy mentioned; anomalies missing.' },
    { criterionId: 'r3', criteria: '1NF and 2NF explanation', maxMarks: 3, score: 1, comment: 'Definitions are inaccurate.' },
    { criterionId: 'r4', criteria: '3NF explanation', maxMarks: 2, score: 1, comment: 'Vague; no transitive dependency.' },
    { criterionId: 'r5', criteria: 'Worked example', maxMarks: 1, score: 0, comment: 'No example.' }]

  },
  s10: {
    submissionId: 's10', suggestedMarks: 7, maxMarks: 10, confidence: 0.71, similarity: 0.66, model: 'Judge0 test runner + code rubric scorer v1.1', evaluatedAt: ago(100),
    matchedConcepts: ['Case-insensitive comparison', 'Handles empty string'],
    missingConcepts: ['Skips non-alphanumeric', 'Two-pointer approach'],
    feedback: 'The reverse-and-compare idea works for plain words but punctuation and spaces are not removed, so 2 of 5 cases fail. It also uses O(n) extra memory.',
    rubric: [
    { criterionId: 'r1', criteria: 'Correctness (test cases)', maxMarks: 6, score: 4, comment: '3 of 5 test cases passed.' },
    { criterionId: 'r2', criteria: 'Approach & efficiency', maxMarks: 2, score: 1.5, comment: 'Correct idea; O(n) extra space.' },
    { criterionId: 'r3', criteria: 'Edge cases', maxMarks: 1, score: 0.5, comment: 'Empty string handled; punctuation not.' },
    { criterionId: 'r4', criteria: 'Readability', maxMarks: 1, score: 1, comment: 'Concise and clear.' }],

    testResults: [
    { id: 'tc1', label: 'Mixed punctuation', passed: false, runtimeMs: 4 },
    { id: 'tc2', label: 'Not a palindrome', passed: true, runtimeMs: 2 },
    { id: 'tc3', label: 'Empty string', passed: true, runtimeMs: 1 },
    { id: 'tc4', label: 'Hidden case 1', passed: false, runtimeMs: 3, hidden: true },
    { id: 'tc5', label: 'Hidden case 2', passed: true, runtimeMs: 2, hidden: true }]

  },
  s11: {
    submissionId: 's11', suggestedMarks: 9, maxMarks: 10, confidence: 0.91, similarity: 0.89, model: MODEL, evaluatedAt: ago(DAY),
    matchedConcepts: ['Normalization', 'Redundancy reduction', 'Update anomalies', 'Normal forms', 'Partial dependency', '3NF explanation'],
    missingConcepts: ['Example decomposition'],
    feedback: 'Precise, well-structured answer covering all normal forms. Adding a worked decomposition would make it complete.',
    rubric: [
    { criterionId: 'r1', criteria: 'Definition of normalization', maxMarks: 2, score: 2, comment: 'Precise.' },
    { criterionId: 'r2', criteria: 'Redundancy & anomalies', maxMarks: 2, score: 2, comment: 'Complete.' },
    { criterionId: 'r3', criteria: '1NF and 2NF explanation', maxMarks: 3, score: 3, comment: 'Complete.' },
    { criterionId: 'r4', criteria: '3NF explanation', maxMarks: 2, score: 2, comment: 'Transitive dependency explained.' },
    { criterionId: 'r5', criteria: 'Worked example', maxMarks: 1, score: 0, comment: 'No example.' }]

  },
  s12: {
    submissionId: 's12', suggestedMarks: 3.5, maxMarks: 5, confidence: 0.82, similarity: 0.74, model: MODEL, evaluatedAt: ago(6 * HOUR),
    matchedConcepts: ['Single vs multiple inheritance', 'State and constructors'],
    missingConcepts: ['Default methods', 'Design choice'],
    feedback: 'Core structural differences are right. The answer overlooks default methods (Java 8+) and does not say when to prefer each.',
    rubric: [
    { criterionId: 'r1', criteria: 'Structural differences', maxMarks: 3, score: 2.5, comment: 'Mostly correct; default methods missing.' },
    { criterionId: 'r2', criteria: 'When to use which', maxMarks: 2, score: 1, comment: 'Not discussed.' }]

  }
};

export const teacherReviews: Record<string, TeacherReview> = {
  s4: { finalMarks: 7.5, feedback: 'Good understanding of normalization, but explanation of 3NF was incomplete.', comments: 'Reduced by 0.5: 2NF is stated without an example.', reviewedBy: 'Dr. Meera Kulkarni', reviewedAt: ago(2 * DAY - 3 * HOUR), acceptedAI: false },
  s7: { finalMarks: 5, feedback: 'Complete and precise.', comments: '', reviewedBy: 'Prof. Anil Deshpande', reviewedAt: ago(4 * DAY), acceptedAI: true },
  s11: { finalMarks: 9, feedback: 'Precise, well-structured answer covering all normal forms. Adding a worked decomposition would make it complete.', comments: '', reviewedBy: 'Dr. Meera Kulkarni', reviewedAt: ago(20 * HOUR), acceptedAI: true }
};

/* ---------------------------------------------------------------- results */

export const results: ResultRecord[] = [
{ id: 'res1', studentId: 'st5', studentName: 'Sneha Desai', rollNo: '220105', assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', marks: 19.5, maxMarks: 25, status: 'Published', reviewedBy: 'Dr. Meera Kulkarni', date: ago(2 * DAY - 3 * HOUR) },
{ id: 'res2', studentId: 'st11', studentName: 'Neha Gupta', rollNo: '220111', assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', marks: 21, maxMarks: 25, status: 'Approved', reviewedBy: 'Dr. Meera Kulkarni', date: ago(20 * HOUR) },
{ id: 'res3', studentId: 'st4', studentName: 'Rahul Patil', rollNo: '220104', assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', marks: 18, maxMarks: 25, status: 'Needs Review', reviewedBy: null, date: ago(95) },
{ id: 'res4', studentId: 'st3', studentName: 'Rohan Joshi', rollNo: '220103', assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', marks: 15.5, maxMarks: 25, status: 'Needs Review', reviewedBy: null, date: ago(3 * HOUR) },
{ id: 'res5', studentId: 'st6', studentName: 'Aditya Deshmukh', rollNo: '220106', assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', marks: 11, maxMarks: 25, status: 'Needs Review', reviewedBy: null, date: ago(4 * HOUR) },
{ id: 'res6', studentId: 'st1', studentName: 'Aarav Shah', rollNo: '220101', assessmentId: 'a3', assessmentTitle: 'Java Programming Assessment', marks: 17.5, maxMarks: 20, status: 'AI Evaluated', reviewedBy: null, date: ago(5 * HOUR) },
{ id: 'res7', studentId: 'st7', studentName: 'Isha Mehta', rollNo: '220107', assessmentId: 'a2', assessmentTitle: 'Operating Systems Quiz', marks: 9.5, maxMarks: 10, status: 'Published', reviewedBy: 'Prof. Anil Deshpande', date: ago(4 * DAY) },
{ id: 'res8', studentId: 'st9', studentName: 'Ananya Iyer', rollNo: '220109', assessmentId: 'a2', assessmentTitle: 'Operating Systems Quiz', marks: 10, maxMarks: 10, status: 'Published', reviewedBy: 'Prof. Anil Deshpande', date: ago(4 * DAY) },
{ id: 'res9', studentId: 'st2', studentName: 'Priya Patil', rollNo: '220102', assessmentId: 'a2', assessmentTitle: 'Operating Systems Quiz', marks: 7, maxMarks: 10, status: 'Published', reviewedBy: 'Prof. Anil Deshpande', date: ago(4 * DAY) },
{ id: 'res10', studentId: 'st5', studentName: 'Sneha Desai', rollNo: '220105', assessmentId: 'a4', assessmentTitle: 'Data Structures Evaluation', marks: 24, maxMarks: 30, status: 'Published', reviewedBy: 'Dr. Meera Kulkarni', date: ago(2 * DAY) },
{ id: 'res11', studentId: 'st8', studentName: 'Karan Nair', rollNo: '220108', assessmentId: 'a4', assessmentTitle: 'Data Structures Evaluation', marks: 18.5, maxMarks: 30, status: 'Published', reviewedBy: 'Dr. Meera Kulkarni', date: ago(2 * DAY) },
{ id: 'res12', studentId: 'st10', studentName: 'Vikram Rao', rollNo: '220110', assessmentId: 'a4', assessmentTitle: 'Data Structures Evaluation', marks: 21, maxMarks: 30, status: 'Published', reviewedBy: 'Dr. Meera Kulkarni', date: ago(2 * DAY) },
{ id: 'res13', studentId: 'st12', studentName: 'Omkar Pawar', rollNo: '220112', assessmentId: 'a7', assessmentTitle: 'Theory of Computation Unit Test', marks: 12, maxMarks: 20, status: 'Published', reviewedBy: 'Prof. Anil Deshpande', date: ago(6 * DAY) },
{ id: 'res14', studentId: 'st1', studentName: 'Aarav Shah', rollNo: '220101', assessmentId: 'a7', assessmentTitle: 'Theory of Computation Unit Test', marks: 17, maxMarks: 20, status: 'Published', reviewedBy: 'Prof. Anil Deshpande', date: ago(6 * DAY) },
{ id: 'res15', studentId: 'st10', studentName: 'Vikram Rao', rollNo: '220110', assessmentId: 'a3', assessmentTitle: 'Java Programming Assessment', marks: 14, maxMarks: 20, status: 'Needs Review', reviewedBy: null, date: ago(110) }];


/* --------------------------------------------- student-facing (Sneha Desai) */

export const studentAssessments: StudentAssessment[] = [
{ assessmentId: 'a3', title: 'Java Programming Assessment', subject: 'Object Oriented Programming', dueDate: ahead(3), status: 'In Progress', answered: 1, totalQuestions: 3, maxMarks: 20 },
{ assessmentId: 'a8', title: 'Compiler Design Quiz', subject: 'Compiler Design', dueDate: ahead(6), status: 'Upcoming', answered: 0, totalQuestions: 2, maxMarks: 10 },
{ assessmentId: 'a6', title: 'Software Engineering Case Study', subject: 'Software Engineering', dueDate: ago(3 * DAY), status: 'Evaluating', answered: 1, totalQuestions: 1, maxMarks: 20, submittedAt: ago(3 * DAY + 2 * HOUR) },
{ assessmentId: 'a2', title: 'Operating Systems Quiz', subject: 'Operating Systems', dueDate: ago(5 * DAY), status: 'Submitted', answered: 2, totalQuestions: 2, maxMarks: 10, submittedAt: ago(5 * DAY + 3 * HOUR) },
{ assessmentId: 'a1', title: 'DBMS Internal Assessment', subject: 'Database Management Systems', dueDate: ago(2 * DAY), status: 'Result Published', answered: 3, totalQuestions: 3, maxMarks: 25, submittedAt: ago(2 * DAY + 4 * HOUR), score: 19.5 },
{ assessmentId: 'a4', title: 'Data Structures Evaluation', subject: 'Data Structures', dueDate: ago(9 * DAY), status: 'Result Published', answered: 3, totalQuestions: 3, maxMarks: 30, submittedAt: ago(9 * DAY + 2 * HOUR), score: 24 }];


/** Saved drafts for in-progress assessments, keyed by assessment id then question id. */
export const studentDrafts: Record<string, Record<string, {text?: string;code?: string;language?: string;fileName?: string;}>> = {
  a3: {
    q4: {
      text: 'An abstract class can have constructors, instance variables and both abstract and concrete methods, but a class can extend only one abstract class. An interface defines a contract that a class implements; a class can implement multiple interfaces. Since Java 8, interfaces can also have default and static methods.'
    }
  }
};

export const studentResults: StudentResult[] = [
{
  assessmentId: 'a1', assessmentTitle: 'DBMS Internal Assessment', subject: 'Database Management Systems', score: 19.5, maxMarks: 25, status: 'Published', approvedBy: 'Dr. Meera Kulkarni', approvedAt: ago(2 * DAY - 3 * HOUR), classAverage: 17.2,
  questions: [
  { questionNumber: 1, questionText: questions[0].text, questionType: 'text', maxMarks: 10, aiSuggested: 8, teacherFinal: 7.5, feedback: 'Good understanding of normalization, but explanation of 3NF was incomplete.', teacherComment: 'Mention transitive dependency explicitly when defining 3NF, and support 2NF with a short example.', matchedConcepts: ['Normalization', 'Redundancy reduction', 'Normal forms'], missingConcepts: ['3NF explanation'] },
  { questionNumber: 2, questionText: questions[1].text, questionType: 'handwritten', maxMarks: 10, aiSuggested: 8, teacherFinal: 8, feedback: 'Clear diagram and correct sequence of levels. Distinguish logical and physical data independence for full marks.', matchedConcepts: ['External level', 'Conceptual level', 'Internal level', 'Diagram'], missingConcepts: ['Logical vs physical data independence'] },
  { questionNumber: 3, questionText: questions[2].text, questionType: 'text', maxMarks: 5, aiSuggested: 4, teacherFinal: 4, feedback: 'Accurate comparison of all three commands. Rollback behaviour was not discussed.', matchedConcepts: ['DELETE with WHERE', 'TRUNCATE removes all rows', 'DROP removes structure'], missingConcepts: ['Rollback behaviour'] }]

},
{
  assessmentId: 'a4', assessmentTitle: 'Data Structures Evaluation', subject: 'Data Structures', score: 24, maxMarks: 30, status: 'Published', approvedBy: 'Dr. Meera Kulkarni', approvedAt: ago(2 * DAY), classAverage: 22.1,
  questions: [
  { questionNumber: 1, questionText: questions[8].text, questionType: 'text', maxMarks: 10, aiSuggested: 8.5, teacherFinal: 9, feedback: 'All four rotation cases explained correctly with a clean worked example.', teacherComment: 'Raised by 0.5 — the LR example was traced carefully.', matchedConcepts: ['Balance factor', 'LL / RR rotations', 'LR / RL rotations', 'Worked example'], missingConcepts: [] },
  { questionNumber: 2, questionText: 'Compare BFS and DFS traversal and give one application of each.', questionType: 'text', maxMarks: 10, aiSuggested: 8, teacherFinal: 8, feedback: 'Correct comparison of traversal order and data structures used. Applications were generic.', matchedConcepts: ['Queue vs stack', 'Traversal order'], missingConcepts: ['Specific applications'] },
  { questionNumber: 3, questionText: 'Explain collision resolution techniques in hashing.', questionType: 'handwritten', maxMarks: 10, aiSuggested: 7, teacherFinal: 7, feedback: 'Chaining and linear probing explained well; quadratic probing and double hashing were missing.', matchedConcepts: ['Chaining', 'Linear probing'], missingConcepts: ['Quadratic probing', 'Double hashing'] }]

}];


/* --------------------------------------------- notifications & activity */

export const notifications: AppNotification[] = [
{ id: 'n1', audience: 'teacher', title: '3 submissions require review', description: 'DBMS Internal Assessment · low-confidence AI scores', type: 'review', createdAt: ago(12), read: false, href: '/teacher/evaluations' },
{ id: 'n2', audience: 'teacher', title: 'Bulk processing completed', description: 'Software Engineering Case Study · 48 answer sheets', type: 'success', createdAt: ago(80), read: false, href: '/teacher/bulk-processing' },
{ id: 'n3', audience: 'teacher', title: 'OCR processing failed for 2 sheets', description: 'Class_AnswerSheets.pdf · pages 67 and 73', type: 'error', createdAt: ago(4 * HOUR), read: false, href: '/teacher/manual-review' },
{ id: 'n4', audience: 'teacher', title: 'Assessment published', description: 'Data Structures Evaluation results are visible to 62 students', type: 'info', createdAt: ago(2 * DAY), read: true, href: '/teacher/results' },
{ id: 'n5', audience: 'student', title: 'Result published', description: 'DBMS Internal Assessment · approved by Dr. Meera Kulkarni', type: 'success', createdAt: ago(2 * DAY - 3 * HOUR), read: false, href: '/student/results/a1' },
{ id: 'n6', audience: 'student', title: 'Java Programming Assessment due in 3 days', description: '1 of 3 answers saved as draft', type: 'review', createdAt: ago(5 * HOUR), read: false, href: '/student/assessment/a3' },
{ id: 'n7', audience: 'student', title: 'Submission received', description: 'Software Engineering Case Study is being evaluated', type: 'info', createdAt: ago(3 * DAY), read: true, href: '/student/submissions' }];


export const activity: ActivityItem[] = [
{ id: 'ac1', type: 'ai', title: 'AI evaluation completed', detail: '18 answers · DBMS Internal Assessment, Q1', createdAt: ago(20) },
{ id: 'ac2', type: 'edit', title: 'Teacher modified evaluation', detail: 'Sneha Desai · DBMS Q1 · 8 → 7.5', createdAt: ago(55) },
{ id: 'ac3', type: 'submission', title: 'Student submission received', detail: 'Vikram Rao · Java Programming Assessment', createdAt: ago(110) },
{ id: 'ac4', type: 'ai', title: 'Bulk OCR finished', detail: '48 sheets · Software Engineering Case Study', createdAt: ago(80 + HOUR) },
{ id: 'ac5', type: 'publish', title: 'Assessment published', detail: 'Data Structures Evaluation · 62 students', createdAt: ago(2 * DAY) }];