'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AuthCardLayout } from '@/components/auth/AuthCardLayout';
import { useAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput, evaluatePasswordRules } from '@/components/ui/PasswordInput';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const { messages } = useI18n();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!name.trim() || !username.trim() || !email.trim() || !password || !confirmPassword) {
      setErrorMessage(messages.auth.validation.required);
      return;
    }

    const rules = evaluatePasswordRules(password);
    if (!Object.values(rules).every(Boolean)) {
      setErrorMessage(messages.auth.validation.weakPassword);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(messages.auth.validation.passwordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      });

      // Keep user on /register, reset form cleanly, and show success toast (FR-01 / T1.2)
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      showToast(messages.auth.register.successToast, 'success');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to register.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCardLayout>
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-semibold text-text-primary">
          {messages.auth.register.title}
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">{messages.auth.register.subtitle}</p>
      </div>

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
          label={messages.auth.fields.name}
          placeholder={messages.auth.fields.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          required
        />

        <Input
          label={messages.auth.fields.username}
          placeholder={messages.auth.fields.usernamePlaceholder}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        <Input
          type="email"
          label={messages.auth.fields.email}
          placeholder={messages.auth.fields.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <PasswordInput
          label={messages.auth.fields.password}
          placeholder={messages.auth.fields.passwordPlaceholder}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showPasswordLabel={messages.auth.fields.showPassword}
          hidePasswordLabel={messages.auth.fields.hidePassword}
          showStrengthRules
          ruleLabels={messages.auth.passwordRules}
          autoComplete="new-password"
          required
        />

        <PasswordInput
          label={messages.auth.fields.confirmPassword}
          placeholder={messages.auth.fields.confirmPasswordPlaceholder}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          showPasswordLabel={messages.auth.fields.showPassword}
          hidePasswordLabel={messages.auth.fields.hidePassword}
          autoComplete="new-password"
          required
        />

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {messages.auth.register.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-secondary">
        {messages.auth.register.hasAccount}{' '}
        <Link href="/login" className="font-medium text-accent hover:underline">
          {messages.auth.register.loginLink}
        </Link>
      </p>
    </AuthCardLayout>
  );
}
