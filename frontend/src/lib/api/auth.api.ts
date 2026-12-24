import { apiFetch } from '@/lib/api';
import type { AuthUser } from '@/types/user';

export interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
}

export async function loginApi(
  identifier: string,
  password: string,
): Promise<{ token: string; user: AuthUser }> {
  return apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ identifier, password }),
  });
}

export async function registerApi(payload: RegisterPayload): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/auth/register', {
    method: 'POST',
    token: null,
    body: JSON.stringify(payload),
  });
}

export async function logoutApi(token: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/auth/logout', {
    method: 'POST',
    token,
  });
}

export async function getMeApi(token: string): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/auth/me', { token });
}

export async function forgotPasswordApi(email: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordApi(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ token, newPassword }),
  });
}
