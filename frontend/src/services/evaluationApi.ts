import { activity, aiEvaluations, demoUsers, questions, submissions, teacherReviews } from '../data/mockData';
import type { EvaluationDetail, ReviewPayload, Submission, TeacherReview } from '../types/evaluation';
import { apiClient, request } from './apiClient';

const REVIEW_STATUSES = ['Needs Review', 'AI Evaluated'];

function reviewQueue(): Submission[] {
  return submissions.
  filter((s) => REVIEW_STATUSES.includes(s.status)).
  sort((a, b) => (a.confidence ?? 1) - (b.confidence ?? 1));
}

/** /evaluations — AI suggestions (via FastAPI/SBERT) and teacher decisions. */
export const evaluationApi = {
  /** Submissions waiting for a teacher decision, lowest AI confidence first. */
  queue: () => request<Submission[]>(() => reviewQueue(), () => apiClient.get('/evaluations/queue')),

  getDetail: (submissionId: string) =>
  request<EvaluationDetail>(
    () => {
      const submission = submissions.find((s) => s.id === submissionId);
      if (!submission) throw new Error('This submission could not be found.');
      const question = questions.find((q) => q.id === submission.questionId);
      if (!question) throw new Error('The question for this submission is missing.');
      const queue = reviewQueue();
      const index = queue.findIndex((s) => s.id === submissionId);
      return {
        submission,
        question,
        evaluation: aiEvaluations[submissionId] ?? null,
        review: teacherReviews[submissionId] ?? null,
        queue: {
          position: index + 1,
          total: queue.length,
          prevId: index > 0 ? queue[index - 1].id : null,
          nextId: index >= 0 && index < queue.length - 1 ? queue[index + 1].id : null
        }
      };
    },
    () => apiClient.get(`/evaluations/${submissionId}`)
  ),

  /** Teacher approves the final marks. Only approved results can be published to students. */
  approve: (submissionId: string, payload: ReviewPayload) =>
  request<TeacherReview>(
    () => {
      const submission = submissions.find((s) => s.id === submissionId);
      if (!submission) throw new Error('Submission not found.');
      if (payload.finalMarks < 0 || payload.finalMarks > submission.maxMarks) {
        throw new Error(`Final marks must be between 0 and ${submission.maxMarks}.`);
      }
      const review: TeacherReview = {
        ...payload,
        reviewedBy: demoUsers.teacher.name,
        reviewedAt: new Date().toISOString()
      };
      teacherReviews[submissionId] = review;
      submission.status = 'Approved';
      submission.finalScore = payload.finalMarks;
      activity.unshift({
        id: `ac-${Date.now()}`,
        type: payload.acceptedAI ? 'ai' : 'edit',
        title: payload.acceptedAI ? 'AI suggestion accepted' : 'Teacher modified evaluation',
        detail: `${submission.studentName} · ${submission.assessmentTitle} Q${submission.questionNumber}`,
        createdAt: review.reviewedAt
      });
      return review;
    },
    () => apiClient.post(`/evaluations/${submissionId}/approve`, payload),
    800
  ),

  /** Run the AI/ML service for this answer and return its advisory suggestion. */
  reEvaluate: (submissionId: string) =>
    request<{ suggestedMarks: number; model: string }>(
      () => {
        const existing = aiEvaluations[submissionId];
        if (!existing) throw new Error('AI evaluation is unavailable in demo mode.');
        return { suggestedMarks: existing.suggestedMarks, model: existing.model ?? 'demo' };
      },
      () => apiClient.post(`/evaluations/${submissionId}/re-evaluate`),
      600
    ),

  /** Correct the OCR transcript of a handwritten answer. */
  updateOcrText: (submissionId: string, ocrText: string) =>
    request<{ ocrText: string }>(
      () => {
        const submission = submissions.find((s) => s.id === submissionId);
        if (!submission) throw new Error('Submission not found.');
        submission.ocrText = ocrText;
        return { ocrText };
      },
      () => apiClient.patch(`/evaluations/${submissionId}/ocr-text`, { ocrText })
    ),

  /** Move one scanned page to a different question of the same assessment. */
  remapPage: (submissionId: string, pageId: string, questionId: string) =>
    request<{ pageId: string; questionId: string }>(
      () => ({ pageId, questionId }),
      () => apiClient.post(`/evaluations/${submissionId}/remap-page`, { pageId, questionId })
    )
};