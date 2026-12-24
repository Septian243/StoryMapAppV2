'use client';

import { RouteGuard } from '@/components/auth/RouteGuard';
import { useI18n } from '@/components/providers/I18nProvider';

function AddStoryPlaceholder() {
  const { messages } = useI18n();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-3xl font-semibold text-text-primary">
        {messages.auth.guard.addTitle}
      </h1>
      <p className="mt-2 text-sm text-text-secondary">{messages.auth.guard.comingSoon}</p>
    </main>
  );
}

export default function AddStoryPage() {
  return (
    <RouteGuard allowedRoles={['USER']}>
      <AddStoryPlaceholder />
    </RouteGuard>
  );
}
