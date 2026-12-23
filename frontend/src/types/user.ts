export type UserRole = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  role: UserRole;
}
