'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import enMessages from '@/lib/i18n/en.json';
import idMessages from '@/lib/i18n/id.json';

export type Locale = 'id' | 'en';
export type Messages = typeof idMessages;

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  messages: Messages;
}

const STORAGE_KEY = 'storymap-locale';

const DICTIONARIES: Record<Locale, Messages> = {
  id: idMessages,
  en: enMessages,
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('id');

  useEffect(() => {
    const stored =
      typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function'
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;

    const initial: Locale = stored === 'en' || stored === 'id' ? stored : 'id';
    setLocaleState(initial);
    document.documentElement.lang = initial;
  }, []);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    document.documentElement.lang = nextLocale;
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'id' ? 'en' : 'id';
      document.documentElement.lang = next;
      if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
      return next;
    });
  }, []);

  return (
    <I18nContext.Provider
      value={{
        locale,
        setLocale,
        toggleLocale,
        messages: DICTIONARIES[locale],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}

export function useOptionalI18n(): I18nContextValue | undefined {
  return useContext(I18nContext);
}
