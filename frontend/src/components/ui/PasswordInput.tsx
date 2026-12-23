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
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  showStrengthRules?: boolean;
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
    id,
    value,
    defaultValue,
    onChange,
    showPasswordLabel = 'Tampilkan password',
    hidePasswordLabel = 'Sembunyikan password',
    showStrengthRules = false,
    ruleLabels = DEFAULT_RULE_LABELS,
    className = '',
    ...props
  },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? ''));
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const currentValue = value !== undefined ? String(value) : internalValue;
  const rules = evaluatePasswordRules(currentValue);

  const describedBy =
    [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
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
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[44px] w-full rounded-md border bg-surface py-2 pl-3.5 pr-12 text-base text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            error ? 'border-status-danger' : 'border-border-subtle'
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? hidePasswordLabel : showPasswordLabel}
          className="absolute right-1 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-text-secondary hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {showStrengthRules && (
        <ul className="mt-1 space-y-1 text-xs" aria-label="Password rules">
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
                  passed ? 'text-status-success' : 'text-text-muted'
                }`}
              >
                {passed ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{text}</span>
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
