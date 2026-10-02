import React, { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../services/authApi';
import { TOKEN_KEY } from '../services/apiClient';
import type { LoginPayload, RegisterPayload, User } from '../types/user';

/**
 * Mock authentication state. The shape (token + user, persisted to storage)
 * mirrors a JWT flow so the Express `/auth` endpoints can be dropped in later
 * without touching components.
 */
interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
}

const USER_KEY = 'smarteval.user';
const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function persist(token: string, user: User, remember: boolean) {
  const store = remember ? localStorage : sessionStorage;
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify(user));
}

export function AuthProvider({ children }: {children: ReactNode;}) {
  const [user, setUser] = useState<User | null>(readStoredUser);

  const login = useCallback(async (payload: LoginPayload) => {
    const { token, user: next } = await authApi.login(payload);
    persist(token, next, payload.remember);
    setUser(next);
    return next;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const { token, user: next } = await authApi.register(payload);
    persist(token, next, true);
    setUser(next);
    return next;
  }, []);

  const logout = useCallback(() => {
    [localStorage, sessionStorage].forEach((store) => {
      store.removeItem(TOKEN_KEY);
      store.removeItem(USER_KEY);
    });
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, isAuthenticated: !!user, login, register, logout }), [user, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}