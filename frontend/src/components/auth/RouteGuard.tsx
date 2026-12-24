'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import type { UserRole } from '@/types/user';

export interface RouteGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const { user, isLoading } = useAuth();
  const { messages } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      const target = pathname || '/';
      router.replace(`/login?redirect=${encodeURIComponent(target)}`);
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      if (user.role === 'ADMIN') {
        router.replace('/admin/moderation');
      } else {
        router.replace('/');
      }
    }
  }, [allowedRoles, isLoading, pathname, router, user]);

  if (isLoading || !user || !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-12">
        <p className="text-sm text-text-secondary">{messages.auth.guard.checkingSession}</p>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-card" />
      </div>
    );
  }

  return <>{children}</>;
}
