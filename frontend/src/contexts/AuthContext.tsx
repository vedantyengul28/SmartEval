import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../services/authApi';
import { TOKEN_KEY } from '../services/apiClient';
import type { LoginPayload, RegisterPayload, User } from '../types/user';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => void;
  refreshUser: (next?: User) => Promise<User>;
}

const USER_KEY = 'smarteval.user';
const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

function readStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function clearStorage() {
  [localStorage, sessionStorage].forEach((store) => {
    store.removeItem(TOKEN_KEY);
    store.removeItem(USER_KEY);
  });
}

function persist(token: string, user: User, remember: boolean) {
  const store = remember ? localStorage : sessionStorage;
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify(user));
}

export function AuthProvider({ children }: {children: ReactNode;}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      const token = readStoredToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const fresh = await authApi.me();
        if (!cancelled) {
          setUser(fresh);
          const remembered = !!localStorage.getItem(TOKEN_KEY);
          persist(token, fresh, remembered);
        }
      } catch {
        clearStorage();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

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
    clearStorage();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (next?: User) => {
    const userToStore = next ?? (await authApi.me());
    setUser(userToStore);
    const token = readStoredToken() ?? '';
    const remembered = !!localStorage.getItem(TOKEN_KEY);
    persist(token, userToStore, remembered);
    return userToStore;
  }, []);

  const value = useMemo(() => ({
    user,
    isAuthenticated: !!user,
    loading,
    login,
    register,
    logout,
    refreshUser,
  }), [user, loading, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
