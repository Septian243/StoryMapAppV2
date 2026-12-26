'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

const PAGE_EXIT_DURATION_MS = 200;
const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];
const AUTH_SWAP_ROUTES = ['/login', '/register'];

interface PageTransitionContextValue {
  isExiting: boolean;
  navigateWithTransition: (href: string) => void;
}

const PageTransitionContext = createContext<PageTransitionContextValue | null>(null);

export function useOptionalPageTransition(): PageTransitionContextValue | null {
  return useContext(PageTransitionContext);
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';

  const [exitingPath, setExitingPath] = useState<string | null>(null);
  const isExiting = exitingPath !== null && exitingPath === pathname;

  const isExitingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearTimers();
    isExitingRef.current = false;
    setExitingPath(null);
  }, [pathname, clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const navigateWithTransition = useCallback(
    (href: string) => {
      if (isExitingRef.current) return;

      if (isReducedMotionPreferred()) {
        router.push(href);
        return;
      }

      isExitingRef.current = true;
      setExitingPath(pathname);

      if (typeof router.prefetch === 'function') {
        router.prefetch(href);
      }

      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        router.push(href);
      }, PAGE_EXIT_DURATION_MS);

      safetyTimerRef.current = window.setTimeout(() => {
        safetyTimerRef.current = null;
        isExitingRef.current = false;
        setExitingPath(null);
      }, 1200);
    },
    [pathname, router],
  );

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;

      if (
        anchor.target === '_blank' ||
        anchor.hasAttribute('download') ||
        anchor.dataset.noTransition === 'true'
      ) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === pathname && url.search === window.location.search) return;

      if (AUTH_SWAP_ROUTES.includes(pathname) && AUTH_SWAP_ROUTES.includes(url.pathname)) {
        return;
      }

      if (isReducedMotionPreferred()) return;

      event.preventDefault();
      navigateWithTransition(`${url.pathname}${url.search}${url.hash}`);
    };

    // Capture phase runs before Next.js <Link> synthetic onClick so exit animation always plays
    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [pathname, navigateWithTransition]);

  const value = useMemo(
    () => ({ isExiting, navigateWithTransition }),
    [isExiting, navigateWithTransition],
  );

  return <PageTransitionContext.Provider value={value}>{children}</PageTransitionContext.Provider>;
}

export function PageTransitionView({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const context = useOptionalPageTransition();
  const isExiting = context?.isExiting ?? false;

  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  const isStoryFormRoute =
    pathname === '/add' ||
    pathname.startsWith('/add/') ||
    /^\/story\/[^/]+\/edit/.test(pathname);
  const transitionKey = isAuthRoute ? '__auth__' : pathname;

  let transitionClass = '';
  if (isExiting) {
    transitionClass = 'animate-page-exit pointer-events-none motion-reduce:animate-none';
  } else if (!isAuthRoute && !isStoryFormRoute) {
    transitionClass = 'animate-page-enter motion-reduce:animate-none';
  }

  return (
    <div key={transitionKey} data-testid="page-transition-view" className={transitionClass}>
      {children}
    </div>
  );
}
