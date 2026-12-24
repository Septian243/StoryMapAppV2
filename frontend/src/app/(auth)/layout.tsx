import type { ReactNode } from 'react';
import { AuthCardLayout } from '@/components/auth/AuthCardLayout';

export default function AuthGroupLayout({ children }: { children: ReactNode }) {
  return <AuthCardLayout>{children}</AuthCardLayout>;
}
