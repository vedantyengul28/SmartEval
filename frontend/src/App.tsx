import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { ProtectedRoute } from './components/routing/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { AssessmentSubmissionPage } from './pages/student/AssessmentSubmissionPage';
import { FeedbackPage } from './pages/student/FeedbackPage';
import { MyAssessmentsPage } from './pages/student/MyAssessmentsPage';
import { ProfilePage } from './pages/student/ProfilePage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { StudentResultDetailPage } from './pages/student/StudentResultDetailPage';
import { StudentResultsPage } from './pages/student/StudentResultsPage';
import { StudentSubmissionsPage } from './pages/student/StudentSubmissionsPage';
import { AIEvaluationsPage } from './pages/teacher/AIEvaluationsPage';
import { AnalyticsPage } from './pages/teacher/AnalyticsPage';
import { AssessmentDetailPage } from './pages/teacher/AssessmentDetailPage';
import { AssessmentsPage } from './pages/teacher/AssessmentsPage';
import { BulkProcessingPage } from './pages/teacher/BulkProcessingPage';
import { CreateAssessmentPage } from './pages/teacher/CreateAssessmentPage';
import { EvaluationWorkspacePage } from './pages/teacher/EvaluationWorkspacePage';
import { ManualReviewPage } from './pages/teacher/ManualReviewPage';
import { QuestionDetailPage } from './pages/teacher/QuestionDetailPage';
import { QuestionsPage } from './pages/teacher/QuestionsPage';
import { ResultsPage } from './pages/teacher/ResultsPage';
import { SettingsPage } from './pages/teacher/SettingsPage';
import { StudentsPage } from './pages/teacher/StudentsPage';
import { SubmissionsPage } from './pages/teacher/SubmissionsPage';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';

/** Routing and providers only. */
export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute role="teacher" />}>
              <Route path="/teacher" element={<AppLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<TeacherDashboard />} />
                <Route path="assessments" element={<AssessmentsPage />} />
                <Route path="assessments/create" element={<CreateAssessmentPage />} />
                <Route path="assessments/:id" element={<AssessmentDetailPage />} />
                <Route path="questions" element={<QuestionsPage />} />
                <Route path="questions/:id" element={<QuestionDetailPage />} />
                <Route path="submissions" element={<SubmissionsPage />} />
                <Route path="evaluations" element={<AIEvaluationsPage />} />
                <Route path="evaluations/:id" element={<EvaluationWorkspacePage />} />
                <Route path="bulk-processing" element={<BulkProcessingPage />} />
                <Route path="manual-review" element={<ManualReviewPage />} />
                <Route path="results" element={<ResultsPage />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute role="student" />}>
              <Route path="/student" element={<AppLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<StudentDashboard />} />
                <Route path="assessments" element={<MyAssessmentsPage />} />
                <Route path="assessment/:id" element={<AssessmentSubmissionPage />} />
                <Route path="submissions" element={<StudentSubmissionsPage />} />
                <Route path="results" element={<StudentResultsPage />} />
                <Route path="results/:id" element={<StudentResultDetailPage />} />
                <Route path="feedback" element={<FeedbackPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <Toaster position="bottom-right" toastOptions={{ style: { fontFamily: 'Inter, system-ui, sans-serif' } }} />
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>);

}