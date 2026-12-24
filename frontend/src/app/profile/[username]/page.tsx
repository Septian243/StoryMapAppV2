'use client';

import { useParams } from 'next/navigation';
import { RouteGuard } from '@/components/auth/RouteGuard';
import { useI18n } from '@/components/providers/I18nProvider';

function ProfilePlaceholder() {
  const { messages } = useI18n();
  const params = useParams<{ username: string }>();

  return (
    <main className="mx-auto max-w-[1080px] px-4 py-10">
      <h1 className="font-serif text-3xl font-semibold text-text-primary">
        {messages.auth.guard.profileTitle} — @{params.username}
      </h1>
      <p className="mt-2 text-sm text-text-secondary">{messages.auth.guard.comingSoon}</p>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <RouteGuard allowedRoles={['USER', 'ADMIN']}>
      <ProfilePlaceholder />
    </RouteGuard>
  );
}
