'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AuthCardLayout } from '@/components/auth/AuthCardLayout';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ApiError, apiFetch } from '@/lib/api';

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
      await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        token: null,
        body: JSON.stringify({ email: email.trim() }),
      });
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
    <AuthCardLayout>
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-semibold text-text-primary">
          {messages.auth.forgotPassword.title}
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">
          {messages.auth.forgotPassword.subtitle}
        </p>
      </div>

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

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <Input
          type="email"
          label={messages.auth.fields.email}
          placeholder={messages.auth.fields.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {messages.auth.forgotPassword.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-accent hover:underline">
          {messages.auth.forgotPassword.backToLogin}
        </Link>
      </p>
    </AuthCardLayout>
  );
}
