'use client';

import { useI18n } from '@/components/providers/I18nProvider';

export default function HomePage() {
  const { messages } = useI18n();

  return (
    <main className="animate-home-enter mx-auto flex min-h-[calc(100vh-68px)] max-w-5xl flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-text-primary">
        {messages.brand.name}
      </h1>
      <p className="max-w-lg text-base text-text-secondary">{messages.homePlaceholder.subtitle}</p>
    </main>
  );
}
