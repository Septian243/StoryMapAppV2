'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { AuthCardLayout } from '@/components/auth/AuthCardLayout';
import { useAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api';

function resolvePostLoginPath(redirectParam: string | null, role: 'USER' | 'ADMIN'): string {
  const isSafeInternal =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//');

  if (role === 'ADMIN') {
    if (!isSafeInternal || redirectParam.startsWith('/add') || redirectParam.startsWith('/bookmarks')) {
      return '/admin/moderation';
    }
    return redirectParam;
  }

  if (isSafeInternal && !redirectParam.startsWith('/admin')) {
    return redirectParam;
  }
  return '/';
}

function LoginForm() {
  const { login } = useAuth();
  const { messages } = useI18n();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim() || !password) {
      setErrorMessage(messages.auth.validation.required);
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password);
      showToast(messages.auth.login.successToast, 'success');
      router.replace(resolvePostLoginPath(redirectParam, loggedInUser.role));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to log in.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCardLayout>
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-semibold text-text-primary">
          {messages.auth.login.title}
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">{messages.auth.login.subtitle}</p>
      </div>

      {redirectParam && (
        <div
          role="status"
          className="mb-5 rounded-md border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs text-text-primary"
        >
          {messages.auth.redirectNotice}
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
          label={messages.auth.fields.identifier}
          placeholder={messages.auth.fields.identifierPlaceholder}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="username"
          required
        />

        <PasswordInput
          label={messages.auth.fields.password}
          placeholder={messages.auth.fields.passwordPlaceholder}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showPasswordLabel={messages.auth.fields.showPassword}
          hidePasswordLabel={messages.auth.fields.hidePassword}
          autoComplete="current-password"
          required
        />

        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-accent hover:text-accent-hover hover:underline"
          >
            {messages.auth.login.forgotLink}
          </Link>
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {messages.auth.login.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-secondary">
        {messages.auth.login.noAccount}{' '}
        <Link href="/register" className="font-medium text-accent hover:underline">
          {messages.auth.login.registerLink}
        </Link>
      </p>
    </AuthCardLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
