import type { ReactNode } from 'react';

export function AuthCardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-[calc(100vh-68px)] items-center justify-center overflow-hidden px-4 py-10">
      {/* Subtle organic contour ornament (allowed on Auth pages per desain.md) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="pointer-events-none absolute -left-16 -top-12 h-72 w-72 text-accent/10"
        fill="none"
      >
        <path
          d="M40 180C60 110 120 50 200 40C185 115 130 170 40 180Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M65 160C90 115 135 80 185 65"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="pointer-events-none absolute -bottom-16 -right-12 h-72 w-72 text-accent/10"
        fill="none"
      >
        <circle cx="130" cy="130" r="85" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 6" />
        <circle cx="130" cy="130" r="52" stroke="currentColor" strokeWidth="1" />
      </svg>

      <div className="relative z-10 w-full max-w-[440px] rounded-card border border-border-subtle bg-surface p-6 shadow-md sm:p-8">
        {children}
      </div>
    </div>
  );
}
