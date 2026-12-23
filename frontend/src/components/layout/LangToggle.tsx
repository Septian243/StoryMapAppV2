'use client';

import { useI18n } from '@/components/providers/I18nProvider';

export interface LangToggleProps {
  className?: string;
}

export function LangToggle({ className = '' }: LangToggleProps) {
  const { locale, toggleLocale, messages } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={messages.lang.switchLabel}
      title={messages.lang.switchLabel}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-pill border border-border-subtle bg-surface px-3 text-xs transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <span className={locale === 'id' ? 'font-semibold text-accent' : 'text-text-muted'}>ID</span>
      <span className="text-border-subtle" aria-hidden="true">
        |
      </span>
      <span className={locale === 'en' ? 'font-semibold text-accent' : 'text-text-muted'}>EN</span>
    </button>
  );
}
