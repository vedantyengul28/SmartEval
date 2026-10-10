import axios from 'axios';

/**
 * Central HTTP client. Every API module goes through `request()`, which
 * returns mock data while VITE_USE_MOCKS is not "false", and calls the
 * Node.js + Express REST API otherwise.
 *
 *   React → Axios (this file) → Express → PostgreSQL / FastAPI / Judge0
 */
const env = (import.meta as ImportMeta & {env?: Record<string, string | undefined>;}).env ?? {};

export const API_BASE_URL = env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';
export const USE_MOCKS = env.VITE_USE_MOCKS !== 'false';
export const TOKEN_KEY = 'smarteval.token';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' }
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message: string = error?.response?.data?.message ?? error?.message ?? 'Network error';
    return Promise.reject(new Error(message));
  }
);

export function mockDelay(ms = 450): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms + Math.random() * 250));
}

/**
 * Use the mock implementation in demo mode, the real endpoint otherwise.
 * Mock results are cloned so UI state never mutates the mock store directly.
 */
export async function request<T>(
mock: () => T | Promise<T>,
real: () => Promise<{data: T;}>,
latency?: number)
: Promise<T> {
  if (USE_MOCKS) {
    await mockDelay(latency);
    return structuredClone(await mock());
  }
  const response = await real();
  const envelope = response.data;
  if (envelope && typeof envelope === 'object' && 'data' in envelope) {
    return envelope.data as T;
  }
  return envelope as T;
}

/** Simulated upload progress for demo mode. */
export function simulateUpload(onProgress: (percent: number) => void, durationMs = 2200): Promise<void> {
  return new Promise((resolve) => {
    let progress = 0;
    const step = 100 / (durationMs / 120);
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + step * (0.6 + Math.random() * 0.8));
      onProgress(Math.round(progress));
      if (progress >= 100) {
        window.clearInterval(timer);
        resolve();
      }
    }, 120);
  });
}