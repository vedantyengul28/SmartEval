export type UserRole = 'teacher' | 'student' | 'staff' | 'admin';

/** Roles a self-service visitor may pick at sign-in. Admin is provisioned internally. */
export const SELF_SERVICE_ROLES: UserRole[] = ['teacher', 'student', 'staff'];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  initials: string;
  title?: string;
  department?: string;
  rollNo?: string;
  program?: string;
  division?: string;
}

export interface Student {
  id: string;
  name: string;
  rollNo: string;
  email: string;
  division: string;
  program: string;
  averageScore: number;
  submissions: number;
  pendingReviews: number;
}

export interface LoginPayload {
  email: string;
  password: string;
  role: UserRole;
  remember: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}