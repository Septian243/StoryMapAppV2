'use client';

import { Moon, Sun } from 'lucide-react';
import { useOptionalI18n } from '@/components/providers/I18nProvider';
import { useTheme } from '@/components/providers/ThemeProvider';

export interface ThemeToggleProps {
  lightLabel?: string;
  darkLabel?: string;
  className?: string;
}

export function ThemeToggle({ lightLabel, darkLabel, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const i18n = useOptionalI18n();
  const isDark = theme === 'dark';

  const resolvedLightLabel =
    lightLabel ?? i18n?.messages.theme.switchToLight ?? 'Switch to light mode';
  const resolvedDarkLabel =
    darkLabel ?? i18n?.messages.theme.switchToDark ?? 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? resolvedLightLabel : resolvedDarkLabel}
      title={isDark ? resolvedLightLabel : resolvedDarkLabel}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border-subtle bg-surface text-text-primary transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      {isDark ? (
        <Sun className="h-5 w-5" aria-hidden="true" />
      ) : (
        <Moon className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}
