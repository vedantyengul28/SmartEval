import {
  ClipboardCheckIcon,
  FileSearchIcon,
  HistoryIcon,
  ChartColumnIcon,
  ListChecksIcon,
  ShieldCheckIcon,
  TriangleAlertIcon,
  UserCheckIcon,
  GaugeIcon,
  LockIcon,
  type LucideIcon } from
'lucide-react';

export const LANDING_SCAN_URL = "/f639d47d-d3b0-4c0e-8e1a-29eafe2da233.jpg";

export const workflowSteps = [
{ title: 'Automate', text: 'Answers are collected, scanned sheets are split per student and read with OCR, and code runs against test cases.' },
{ title: 'Assist', text: 'Semantic AI compares each answer with your model answer and rubric, then proposes marks, concepts and feedback.' },
{ title: 'Verify', text: 'You review every suggestion beside the original answer. Low-confidence cases are surfaced first.' },
{ title: 'Approve', text: 'Only your approved marks reach students — with a record of every adjustment you made.' }];


export type EvaluationTypeId = 'text' | 'handwritten' | 'programming';

export const evaluationTypes: {id: EvaluationTypeId;label: string;heading: string;text: string;pipeline: string[];}[] = [
{
  id: 'text',
  label: 'Typed answers',
  heading: 'Descriptive answers, scored on meaning — not keywords.',
  text: 'SBERT embeddings measure semantic similarity to your model answer, and each rubric criterion is scored separately so you can see exactly where marks were lost.',
  pipeline: ['Answer received', 'Semantic similarity', 'Rubric scoring', 'Teacher review']
},
{
  id: 'handwritten',
  label: 'Handwritten sheets',
  heading: 'Scanned pages, read and compared side by side.',
  text: 'TrOCR extracts handwriting, flags low-confidence regions, and keeps the original scan one click away so you can verify what the model read.',
  pipeline: ['Scan uploaded', 'TrOCR extraction', 'Confidence check', 'Semantic scoring']
},
{
  id: 'programming',
  label: 'Programming',
  heading: 'Code graded on correctness and craft.',
  text: 'Submissions run against visible and hidden test cases through Judge0, then the rubric covers approach, edge cases and readability.',
  pipeline: ['Code submitted', 'Judge0 test run', 'Rubric analysis', 'Teacher review']
}];


export const features: {icon: LucideIcon;title: string;text: string;}[] = [
{ icon: ListChecksIcon, title: 'Rubric-based scoring', text: 'Define criteria once per question. Every AI suggestion is broken down against them.' },
{ icon: FileSearchIcon, title: 'Concept-level feedback', text: 'Matched and missing concepts turn a number into feedback a student can act on.' },
{ icon: TriangleAlertIcon, title: 'Exception queue', text: 'Unreadable pages, unknown roll numbers and OCR failures are routed to one operational queue.' },
{ icon: HistoryIcon, title: 'Adjustment audit trail', text: 'See where you overrode the AI, by how much, and why — per answer and across a class.' },
{ icon: ChartColumnIcon, title: 'Class analytics', text: 'Spot the concepts a whole class missed and the questions that need reteaching.' },
{ icon: LockIcon, title: 'Role-based access', text: 'Teachers evaluate and approve. Students only ever see approved, published results.' }];


export const trustPrinciples: {icon: LucideIcon;title: string;text: string;}[] = [
{ icon: UserCheckIcon, title: 'Teacher approval is mandatory', text: 'No result is visible to a student until a teacher approves it.' },
{ icon: GaugeIcon, title: 'Confidence is always shown', text: 'Every AI score carries a confidence value and semantic similarity.' },
{ icon: ClipboardCheckIcon, title: 'Reasoning is inspectable', text: 'Rubric-level comments explain each suggested mark.' },
{ icon: ShieldCheckIcon, title: 'Uncertain cases are escalated', text: 'Low OCR or model confidence moves work to manual review automatically.' }];