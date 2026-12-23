'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

export interface ThemeToggleProps {
  lightLabel?: string;
  darkLabel?: string;
  className?: string;
}

export function ThemeToggle({
  lightLabel = 'Switch to light mode',
  darkLabel = 'Switch to dark mode',
  className = '',
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? lightLabel : darkLabel}
      title={isDark ? lightLabel : darkLabel}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border-subtle bg-surface text-text-primary transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}
