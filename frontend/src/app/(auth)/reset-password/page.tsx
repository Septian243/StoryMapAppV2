'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { PasswordInput, evaluatePasswordRules } from '@/components/ui/PasswordInput';
import { ApiError } from '@/lib/api';
import { resetPasswordApi } from '@/lib/api/auth.api';

function ResetPasswordForm() {
  const { messages } = useI18n();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isResetDone, setIsResetDone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage(messages.auth.validation.missingToken);
      return;
    }

    if (!newPassword || !confirmPassword) {
      setErrorMessage(messages.auth.validation.required);
      return;
    }

    const rules = evaluatePasswordRules(newPassword);
    if (!Object.values(rules).every(Boolean)) {
      setErrorMessage(messages.auth.validation.weakPassword);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(messages.auth.validation.passwordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPasswordApi(token, newPassword);
      setIsResetDone(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to reset password.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <h1 className="mb-6 text-center font-serif text-2xl font-semibold tracking-tight text-text-primary sm:text-[28px]">
        {messages.auth.formHeading.resetPassword}
      </h1>

      {isResetDone ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-md border border-status-success/40 bg-status-success/10 px-3.5 py-3 text-sm text-status-success"
          >
            {messages.auth.resetPassword.successMessage}
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white transition-all duration-200 hover:bg-accent-hover"
          >
            <span>{messages.auth.resetPassword.goToLogin}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-status-danger/40 bg-status-danger/10 px-3.5 py-2.5 text-sm text-status-danger"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="w-full space-y-4" noValidate>
            <PasswordInput
              appearance="editorial"
              label={messages.auth.fields.newPassword}
              placeholder={messages.auth.fields.passwordPlaceholder}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              showPasswordLabel={messages.auth.fields.showPassword}
              hidePasswordLabel={messages.auth.fields.hidePassword}
              showStrengthRules
              showRulesOnInteract
              ruleLabels={messages.auth.passwordRules}
              autoComplete="new-password"
              required
            />

            <PasswordInput
              appearance="editorial"
              label={messages.auth.fields.confirmNewPassword}
              placeholder={messages.auth.fields.confirmPasswordPlaceholder}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              showPasswordLabel={messages.auth.fields.showPassword}
              hidePasswordLabel={messages.auth.fields.hidePassword}
              autoComplete="new-password"
              required
            />

            <Button type="submit" className="w-full rounded-xl transition-all duration-200" isLoading={isSubmitting}>
              <span>{messages.auth.resetPassword.submit}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
