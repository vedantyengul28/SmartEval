import { demoUsers } from '../data/mockData';
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '../types/user';
import { initialsOf } from '../utils/format';
import { apiClient, request } from './apiClient';

/** POST /auth/login, /auth/register, /auth/forgot-password — JWT issued by Express. */
export const authApi = {
  login: (payload: LoginPayload) =>
  request<AuthResponse>(
    () => {
      if (payload.password.length < 6) throw new Error('Incorrect email or password.');
      const user = demoUsers[payload.role];
      return { token: `demo.${payload.role}.token`, user: { ...user, email: payload.email } };
    },
    () => apiClient.post('/auth/login', payload),
    700
  ),

  register: (payload: RegisterPayload) =>
  request<AuthResponse>(
    () => {
      const base = demoUsers[payload.role];
      return {
        token: `demo.${payload.role}.token`,
        user: { ...base, id: `${payload.role}-new`, name: payload.name, email: payload.email, initials: initialsOf(payload.name) }
      };
    },
    () => apiClient.post('/auth/register', payload),
    800
  ),

  requestPasswordReset: (email: string) =>
  request<{message: string;}>(
    () => ({ message: `If an account exists for ${email}, a reset link is on its way.` }),
    () => apiClient.post('/auth/forgot-password', { email })
  ),

  me: () => request<User>(() => demoUsers.teacher, () => apiClient.get('/auth/me'))
};