'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/lib/api';
import { forgotPasswordApi } from '@/lib/api/auth.api';

export default function ForgotPasswordPage() {
  const { messages } = useI18n();
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim()) {
      setErrorMessage(messages.auth.validation.required);
      return;
    }

    setIsSubmitting(true);
    try {
      await forgotPasswordApi(email.trim());
      setIsSent(true);
      setEmail('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to send reset link.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <h1 className="mb-6 text-center font-serif text-2xl font-semibold tracking-tight text-text-primary sm:text-[28px]">
        {messages.auth.formHeading.forgotPassword}
      </h1>

      {isSent && (
        <div
          role="status"
          className="mb-4 rounded-md border border-status-success/40 bg-status-success/10 px-3.5 py-3 text-sm text-status-success"
        >
          {messages.auth.forgotPassword.successMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-status-danger/40 bg-status-danger/10 px-3.5 py-2.5 text-sm text-status-danger"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="w-full space-y-4" noValidate>
        <Input
          appearance="editorial"
          type="email"
          label={messages.auth.fields.email}
          placeholder={messages.auth.fields.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <Button type="submit" className="w-full rounded-xl transition-all duration-200" isLoading={isSubmitting}>
          <span>{messages.auth.forgotPassword.submit}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>

        <p className="pt-1 text-center text-sm">
          <Link href="/login" className="font-medium text-accent hover:underline">
            {messages.auth.forgotPassword.backToLogin}
          </Link>
        </p>
      </form>
    </div>
  );
}
