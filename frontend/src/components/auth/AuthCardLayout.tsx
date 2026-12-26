'use client';

import { Compass } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { LangToggle } from '@/components/layout/LangToggle';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useI18n } from '@/components/providers/I18nProvider';

type AuthRouteKey = 'login' | 'register' | 'forgotPassword' | 'resetPassword';

function resolveAuthRouteKey(pathname: string | null): AuthRouteKey {
  if (pathname?.startsWith('/register')) return 'register';
  if (pathname?.startsWith('/forgot-password')) return 'forgotPassword';
  if (pathname?.startsWith('/reset-password')) return 'resetPassword';
  return 'login';
}

export function AuthCardLayout({ children }: { children: ReactNode }) {
  const { messages } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [isExiting, setIsExiting] = useState(false);
  const routeKey = resolveAuthRouteKey(pathname);
  const isLogin = routeKey === 'login';
  const isRegister = routeKey === 'register';
  const isSwapRoute = isLogin || isRegister;
  const photoCopy = messages.auth.photoPanel[routeKey];

  const handleExitToHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    event.preventDefault();
    if (isExiting) return;
    setIsExiting(true);
    window.setTimeout(() => {
      router.push('/');
    }, 150);
  };

  return (
    <div
      className={`animate-auth-canvas-enter relative flex min-h-screen flex-col overflow-x-hidden bg-[var(--auth-canvas)] transition-opacity duration-150 motion-reduce:transition-none ${
        isExiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle Topographic Map Contour Lines (6-8% opacity) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none fixed inset-0 h-full w-full"
        fill="none"
      >
        <g stroke="var(--auth-contour)" strokeWidth="1.25">
          <path d="M-80 180C120 110 290 150 420 260C550 370 720 390 890 290C1060 190 1260 220 1520 340" />
          <path d="M-100 260C100 195 270 230 395 335C520 440 710 465 895 365C1080 265 1270 295 1530 415" />
          <path d="M-120 345C80 285 245 315 370 415C495 515 695 545 900 445C1105 345 1280 375 1540 490" />
          <path d="M-60 720C140 620 330 610 510 700C690 790 880 780 1070 670C1260 560 1390 580 1520 650" />
          <path d="M-40 800C160 700 350 690 530 780C710 870 900 860 1090 750C1280 640 1410 660 1540 730" />
          <ellipse cx="180" cy="140" rx="220" ry="120" transform="rotate(-12 180 140)" />
          <ellipse cx="180" cy="140" rx="150" ry="75" transform="rotate(-12 180 140)" />
          <ellipse cx="1260" cy="760" rx="250" ry="140" transform="rotate(14 1260 760)" />
          <ellipse cx="1260" cy="760" rx="170" ry="90" transform="rotate(14 1260 760)" />
        </g>
      </svg>

      {/* Transparent Floating Top Controls (Aligned with Navbar) */}
      <header className="animate-auth-header-enter relative z-20 flex h-14 w-full shrink-0 items-center justify-between px-5 sm:px-8 md:h-[68px]">
        <Link
          href="/"
          onClick={handleExitToHome}
          className="inline-flex min-h-[44px] items-center gap-2.5 text-text-primary transition-opacity hover:opacity-85"
        >
          <Compass className="h-5 w-5 text-accent md:h-6 md:w-6" aria-hidden="true" />
          <span className="font-serif text-lg font-semibold tracking-tight md:text-xl">
            {messages.brand.name}
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* Centered Edge-to-Edge Card with Dual Sliding Swap (Photo Overlay z-20 above Form Panels z-10) */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-4 sm:px-6">
        <div className="animate-auth-card-enter relative flex w-full flex-col overflow-hidden rounded-3xl border border-border-subtle/70 bg-[var(--auth-card)] text-text-primary shadow-[0_20px_50px_-18px_rgba(22,24,23,0.14)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.5)] lg:block lg:h-[540px]">
          {/* Photo Overlay (z-20: Right on Login, slides smoothly over forms to Left on Register) */}
          <div
            data-testid="auth-photo-panel"
            className={`relative z-20 h-40 w-full shrink-0 overflow-hidden bg-[#2B2620] will-change-transform sm:h-44 lg:absolute lg:inset-y-0 lg:left-0 lg:h-full lg:w-[40%] lg:transition-transform lg:duration-[680ms] lg:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
              isRegister
                ? 'lg:[transform:translate3d(0,0,0)]'
                : 'lg:[transform:translate3d(150%,0,0)]'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/auth/editorial-travel.jpg"
              alt={messages.brand.name}
              className="h-full w-full object-cover object-center"
            />

            {/* Feathered Horizontal Blend into Card Surface (Right edge when Photo is on Left for Register) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 hidden w-24 bg-gradient-to-l from-[var(--auth-card)] to-transparent transition-opacity duration-[650ms] motion-reduce:transition-none lg:block ${
                isRegister ? 'opacity-100' : 'opacity-0'
              }`}
            />

            {/* Feathered Horizontal Blend into Card Surface (Left edge when Photo is on Right for Login) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-[var(--auth-card)] to-transparent transition-opacity duration-[650ms] motion-reduce:transition-none lg:block ${
                isRegister ? 'opacity-0' : 'opacity-100'
              }`}
            />

            {/* Subtle bottom gradient for editorial text contrast */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
            />

            <div
              key={routeKey}
              className="animate-editorial-fade absolute inset-x-0 bottom-0 p-5 sm:p-6"
            >
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#F3E3C3]/90">
                6°12&apos;S · 106°49&apos;E
              </p>
              <p className="mt-1.5 font-serif text-xl font-semibold leading-snug text-[#FAF8F5]">
                {photoCopy.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#FAF8F5]/85">
                {photoCopy.subtitle}
              </p>
            </div>
          </div>

          {isSwapRoute ? (
            <>
              {/* Left Form Slot: Login (z-10, slides right under photo when switching to Register) */}
              <div
                aria-hidden={!isLogin}
                className={`z-10 flex-col justify-center px-5 py-6 will-change-transform sm:px-10 sm:py-7 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:h-full lg:w-[60%] lg:transition-[transform,opacity] lg:duration-[680ms] lg:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                  isLogin
                    ? 'flex opacity-100 pointer-events-auto lg:[transform:translate3d(0,0,0)]'
                    : 'hidden opacity-0 pointer-events-none lg:[transform:translate3d(40%,0,0)]'
                }`}
              >
                <LoginForm />
              </div>

              {/* Right Form Slot: Register (z-10, slides left under photo when switching to Login) */}
              <div
                aria-hidden={!isRegister}
                className={`z-10 flex-col justify-center px-5 py-6 will-change-transform sm:px-10 sm:py-7 lg:absolute lg:inset-y-0 lg:right-0 lg:flex lg:h-full lg:w-[60%] lg:transition-[transform,opacity] lg:duration-[680ms] lg:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                  isRegister
                    ? 'flex opacity-100 pointer-events-auto lg:[transform:translate3d(0,0,0)]'
                    : 'hidden opacity-0 pointer-events-none lg:[transform:translate3d(-40%,0,0)]'
                }`}
              >
                <RegisterForm />
              </div>
            </>
          ) : (
            /* Static Left Form Slot for Forgot/Reset Password */
            <div className="z-10 flex flex-col justify-center px-5 py-6 sm:px-10 sm:py-7 lg:absolute lg:inset-y-0 lg:left-0 lg:h-full lg:w-[60%]">
              <div key={pathname ?? routeKey} className="animate-editorial-fade w-full">
                {children}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
