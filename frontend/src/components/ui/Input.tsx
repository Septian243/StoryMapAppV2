import { forwardRef, useId, type InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  appearance?: 'default' | 'auth-dark' | 'editorial' | 'journal';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, helperText, appearance = 'default', id, className = '', ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const describedBy =
    [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(' ') || undefined;

  const isAuthDark = appearance === 'auth-dark';
  const isEditorial = appearance === 'editorial';
  const isJournal = appearance === 'journal';

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className={`text-sm font-medium ${isAuthDark ? 'text-[#D4D6DC]' : 'text-text-primary'}`}
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-[44px] w-full border px-3.5 py-2 text-base transition-colors focus-visible:outline-none ${
          isAuthDark
            ? 'rounded-md bg-[#2C2D31] text-[#F2F4F2] placeholder:text-[#8C9099] focus-visible:ring-2 focus-visible:ring-[#EBD3A7]'
            : isEditorial
              ? 'rounded-xl bg-[var(--auth-input)] text-text-primary placeholder:text-text-muted focus-visible:border-accent/50 focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent/25'
              : isJournal
                ? 'rounded-xl bg-[var(--journal-field-bg)] text-text-primary backdrop-blur-sm placeholder:text-text-muted focus-visible:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-not-allowed'
                : 'rounded-md bg-surface text-text-primary placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-accent'
        } ${
          error
            ? 'border-status-danger'
            : isAuthDark
              ? 'border-[#3E3F44]'
              : isEditorial || isJournal
                ? 'border-border-subtle/80'
                : 'border-border-subtle'
        } ${className}`}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-xs text-status-danger" role="alert">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p
          id={helperId}
          className={`text-xs ${isAuthDark ? 'text-[#9CA0A8]' : 'text-text-secondary'}`}
        >
          {helperText}
        </p>
      )}
    </div>
  );
});
