'use client';

import { Check, Circle, Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';

export interface PasswordRuleLabels {
  minLength: string;
  uppercase: string;
  lowercase: string;
  number: string;
  symbol: string;
}

export interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string;
  helperText?: string;
  appearance?: 'default' | 'auth-dark' | 'editorial';
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  showStrengthRules?: boolean;
  showRulesOnInteract?: boolean;
  ruleLabels?: PasswordRuleLabels;
}

const DEFAULT_RULE_LABELS: PasswordRuleLabels = {
  minLength: 'Minimal 8 karakter',
  uppercase: 'Mengandung huruf besar (A-Z)',
  lowercase: 'Mengandung huruf kecil (a-z)',
  number: 'Mengandung angka (0-9)',
  symbol: 'Mengandung simbol (!@#$...)',
};

export function evaluatePasswordRules(value: string) {
  return {
    minLength: value.length >= 8,
    uppercase: /[A-Z]/.test(value),
    lowercase: /[a-z]/.test(value),
    number: /[0-9]/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
  };
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  {
    label,
    error,
    helperText,
    appearance = 'default',
    id,
    value,
    defaultValue,
    onChange,
    showPasswordLabel = 'Tampilkan password',
    hidePasswordLabel = 'Sembunyikan password',
    showStrengthRules = false,
    showRulesOnInteract = false,
    ruleLabels = DEFAULT_RULE_LABELS,
    className = '',
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? ''));
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const currentValue = value !== undefined ? String(value) : internalValue;
  const rules = evaluatePasswordRules(currentValue);
  const shouldShowRules = showStrengthRules && (!showRulesOnInteract || isFocused || currentValue.length > 0);

  const isAuthDark = appearance === 'auth-dark';
  const isEditorial = appearance === 'editorial';
  const describedBy =
    [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(' ') || undefined;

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
      <div className="relative flex items-center">
        <input
          ref={ref}
          id={inputId}
          type={visible ? 'text' : 'password'}
          value={value}
          defaultValue={value === undefined ? defaultValue : undefined}
          onChange={(e) => {
            if (value === undefined) {
              setInternalValue(e.target.value);
            }
            onChange?.(e);
          }}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[44px] w-full border py-2 pl-3.5 pr-12 text-base transition-colors focus-visible:outline-none ${
            isAuthDark
              ? 'rounded-md bg-[#2C2D31] text-[#F2F4F2] placeholder:text-[#8C9099] focus-visible:ring-2 focus-visible:ring-[#EBD3A7]'
              : isEditorial
                ? 'rounded-xl bg-[var(--auth-input)] text-text-primary placeholder:text-text-muted focus-visible:border-accent/50 focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent/25'
                : 'rounded-md bg-surface text-text-primary placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-accent'
          } ${
            error
              ? 'border-status-danger'
              : isAuthDark
                ? 'border-[#3E3F44]'
                : isEditorial
                  ? 'border-border-subtle/80'
                  : 'border-border-subtle'
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? hidePasswordLabel : showPasswordLabel}
          className={`absolute right-1 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 ${
            isAuthDark
              ? 'text-[#A0A4AD] hover:bg-[#383A40] hover:text-[#F2F4F2] focus-visible:ring-[#EBD3A7]'
              : 'text-text-secondary hover:bg-subtle hover:text-text-primary focus-visible:ring-accent'
          }`}
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {shouldShowRules && (
        <ul
          className="mt-1.5 grid grid-cols-1 gap-x-3 gap-y-1 text-[11px] leading-tight sm:grid-cols-2"
          aria-label="Password rules"
        >
          {(
            [
              ['minLength', ruleLabels.minLength],
              ['uppercase', ruleLabels.uppercase],
              ['lowercase', ruleLabels.lowercase],
              ['number', ruleLabels.number],
              ['symbol', ruleLabels.symbol],
            ] as const
          ).map(([key, text]) => {
            const passed = rules[key];
            return (
              <li
                key={key}
                className={`flex items-center gap-1.5 ${
                  passed
                    ? 'text-status-success'
                    : isAuthDark
                      ? 'text-[#8C9099]'
                      : 'text-text-muted'
                }`}
              >
                {passed ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="whitespace-nowrap">{text}</span>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p id={errorId} className="text-xs text-status-danger" role="alert">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={helperId} className="text-xs text-text-secondary">
          {helperText}
        </p>
      )}
    </div>
  );
});
