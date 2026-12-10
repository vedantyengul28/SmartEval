import { demoUsers, students as mockStudents } from '../data/mockData';
import type { UserRole } from '../types/user';
import { apiClient, request } from './apiClient';

/** An account row as returned by GET /api/admin/users. */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title?: string;
  department?: string;
  isActive: boolean;
  isApproved: boolean;
  rollNo?: string;
  program?: string;
  division?: string;
  createdAt: string;
}

export interface AdminOverview {
  users: number;
  byRole: Record<UserRole, number>;
  subjects: number;
  assessments: number;
  submissions: number;
  bulkJobs: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  assessmentCount?: number;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  rollNo?: string;
  program?: string;
  division?: string;
  title?: string;
  department?: string;
}

export interface UpdateUserPayload {
  name?: string;
  role?: UserRole;
  title?: string;
  department?: string;
  isActive?: boolean;
  isApproved?: boolean;
}

/* ------------------------------------------------------------- mock store */

const DAY = 86_400_000;
const mockUsers: AdminUser[] = [
  { id: demoUsers.admin.id, name: demoUsers.admin.name, email: demoUsers.admin.email, role: 'admin', title: demoUsers.admin.title, department: demoUsers.admin.department, isActive: true, isApproved: true, createdAt: new Date(Date.now() - 200 * DAY).toISOString() },
  { id: demoUsers.teacher.id, name: demoUsers.teacher.name, email: demoUsers.teacher.email, role: 'teacher', title: demoUsers.teacher.title, department: demoUsers.teacher.department, isActive: true, isApproved: true, createdAt: new Date(Date.now() - 140 * DAY).toISOString() },
  { id: demoUsers.staff.id, name: demoUsers.staff.name, email: demoUsers.staff.email, role: 'staff', title: demoUsers.staff.title, department: demoUsers.staff.department, isActive: true, isApproved: true, createdAt: new Date(Date.now() - 90 * DAY).toISOString() },
  ...mockStudents.map((s, i) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    role: 'student' as UserRole,
    rollNo: s.rollNo,
    program: s.program,
    division: s.division,
    isActive: true,
    isApproved: true,
    createdAt: new Date(Date.now() - (60 - i) * DAY).toISOString(),
  })),
];

let mockSubjects: Subject[] = [
  { id: 'sub1', name: 'Database Management Systems', code: 'CS-301', department: 'Computer Engineering', assessmentCount: 3 },
  { id: 'sub2', name: 'Data Structures', code: 'CS-302', department: 'Computer Engineering', assessmentCount: 2 },
  { id: 'sub3', name: 'Operating Systems', code: 'CS-303', department: 'Computer Engineering', assessmentCount: 1 },
  { id: 'sub4', name: 'Theory of Computation', code: 'CS-304', department: 'Computer Engineering', assessmentCount: 1 },
  { id: 'sub5', name: 'Software Engineering', code: 'CS-305', department: 'Computer Engineering', assessmentCount: 1 },
];

function mockAdminOverview(): AdminOverview {
  const byRole: Record<UserRole, number> = { teacher: 0, student: 0, staff: 0, admin: 0 };
  for (const u of mockUsers) byRole[u.role]++;
  return {
    users: mockUsers.length,
    byRole,
    subjects: mockSubjects.length,
    assessments: 6,
    submissions: 148,
    bulkJobs: 4,
  };
}

/** /admin — administrator-only platform management. */
export const adminApi = {
  overview: () => request<AdminOverview>(() => mockAdminOverview(), () => apiClient.get('/admin/overview'), 320),

  users: (role?: UserRole | 'All', search = '') =>
  request<AdminUser[]>(
    () => mockUsers.filter((u) =>
    (role && role !== 'All' ? u.role === role : true) &&
    (search ? `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()) : true)
    ),
    () => apiClient.get('/admin/users', { params: { role, search } }),
    320
  ),

  createUser: (payload: CreateUserPayload) =>
  request<AdminUser>(
    () => {
      if (mockUsers.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
        throw new Error('An account with this email already exists.');
      }
      const created: AdminUser = {
        id: `${payload.role}-${Date.now().toString(36)}`,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        title: payload.title,
        department: payload.department,
        rollNo: payload.rollNo,
        program: payload.program,
        division: payload.division,
        isActive: true,
        isApproved: true,
        createdAt: new Date().toISOString(),
      };
      mockUsers.unshift(created);
      return created;
    },
    () => apiClient.post('/admin/users', payload),
    600
  ),

  updateUser: (id: string, payload: UpdateUserPayload) =>
  request<AdminUser>(
    () => {
      const found = mockUsers.find((u) => u.id === id);
      if (!found) throw new Error('User not found.');
      Object.assign(found, payload);
      return found;
    },
    () => apiClient.put(`/admin/users/${id}`, payload),
    500
  ),

  deactivateUser: (id: string) =>
  request<{id: string;}>(
    () => {
      const found = mockUsers.find((u) => u.id === id);
      if (found) found.isActive = false;
      return { id };
    },
    () => apiClient.delete(`/admin/users/${id}`),
    500
  ),

  subjects: () => request<Subject[]>(() => mockSubjects, () => apiClient.get('/admin/subjects'), 300),

  createSubject: (payload: {name: string;code?: string;department?: string;}) =>
  request<Subject>(
    () => {
      if (mockSubjects.some((s) => s.name.toLowerCase() === payload.name.toLowerCase())) {
        throw new Error('A subject with this name already exists.');
      }
      const created: Subject = { id: `sub-${Date.now().toString(36)}`, name: payload.name, code: payload.code ?? '', department: payload.department ?? '', assessmentCount: 0 };
      mockSubjects = [...mockSubjects, created];
      return created;
    },
    () => apiClient.post('/admin/subjects', payload),
    500
  ),

  updateSubject: (id: string, payload: {name?: string;code?: string;department?: string;}) =>
  request<Subject>(
    () => {
      const found = mockSubjects.find((s) => s.id === id);
      if (!found) throw new Error('Subject not found.');
      Object.assign(found, payload);
      return found;
    },
    () => apiClient.put(`/admin/subjects/${id}`, payload),
    500
  ),

  deleteSubject: (id: string) =>
  request<{id: string;}>(
    () => {
      mockSubjects = mockSubjects.filter((s) => s.id !== id);
      return { id };
    },
    () => apiClient.delete(`/admin/subjects/${id}`),
    450
  ),
};
