/**
 * Single import point for all API modules.
 *
 *   import { evaluationApi } from '../services/api';
 *
 * Set VITE_API_BASE_URL and VITE_USE_MOCKS=false in `.env` to switch from the
 * demo data layer to the Node.js + Express REST API.
 */
export { apiClient, API_BASE_URL, USE_MOCKS } from './apiClient';
export { authApi } from './authApi';
export { assessmentApi } from './assessmentApi';
export { questionApi } from './questionApi';
export { submissionApi } from './submissionApi';
export type { AnswerMap } from './submissionApi';
export { evaluationApi } from './evaluationApi';
export { resultApi } from './resultApi';
export { bulkProcessingApi } from './bulkProcessingApi';
export { studentApi } from './studentApi';
export { dashboardApi } from './dashboardApi';