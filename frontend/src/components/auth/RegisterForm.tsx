'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput, evaluatePasswordRules } from '@/components/ui/PasswordInput';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api';

export function RegisterForm() {
  const { register } = useAuth();
  const { messages } = useI18n();
  const { showToast } = useToast();
  const router = useRouter();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rules = evaluatePasswordRules(password);
  const ruleEntries = [
    ['minLength', messages.auth.passwordStrength.items.minLength],
    ['uppercase', messages.auth.passwordStrength.items.uppercase],
    ['lowercase', messages.auth.passwordStrength.items.lowercase],
    ['number', messages.auth.passwordStrength.items.number],
    ['symbol', messages.auth.passwordStrength.items.symbol],
  ] as const;

  const passedCount = ruleEntries.filter(([key]) => rules[key]).length;
  const progressPercent = passedCount * 20;
  const missingLabels = ruleEntries.filter(([key]) => !rules[key]).map(([, label]) => label);

  const activeBarColor =
    passedCount <= 2 ? 'bg-status-danger' : passedCount <= 4 ? 'bg-status-warning' : 'bg-accent';
  const statusLabel =
    passedCount <= 2
      ? messages.auth.passwordStrength.status.weak
      : passedCount <= 4
        ? messages.auth.passwordStrength.status.medium
        : messages.auth.passwordStrength.status.strong;
  const statusToneClass =
    password.length === 0
      ? hasAttemptedSubmit
        ? 'text-status-danger'
        : 'text-text-muted'
      : passedCount === 5
        ? 'font-medium text-status-success'
        : passedCount <= 2
          ? 'text-status-danger'
          : 'text-status-warning';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setHasAttemptedSubmit(true);

    if (!name.trim() || !username.trim() || !email.trim() || !password || !confirmPassword) {
      setErrorMessage(messages.auth.validation.required);
      return;
    }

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
      const trimmedEmail = email.trim();
      await register({
        name: name.trim(),
        username: username.trim(),
        email: trimmedEmail,
        password,
      });

      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setHasAttemptedSubmit(false);
      showToast(messages.auth.register.successToast, 'success');
      router.push(`/login?email=${encodeURIComponent(trimmedEmail)}`);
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
    <div className="w-full">
      <h1 className="mb-6 text-center font-serif text-2xl font-semibold tracking-tight text-text-primary sm:text-[28px]">
        {messages.auth.formHeading.register}
      </h1>

      {errorMessage && (
        <div
          role="alert"
          className="mb-3 rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-xs text-status-danger"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="w-full space-y-3.5" noValidate>
        <Input
          appearance="editorial"
          label={messages.auth.fields.name}
          placeholder={messages.auth.fields.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-[40px] py-2 text-sm"
          autoComplete="name"
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            appearance="editorial"
            label={messages.auth.fields.username}
            placeholder={messages.auth.fields.usernamePlaceholder}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-h-[40px] py-2 text-sm"
            autoComplete="username"
            required
          />

          <Input
            appearance="editorial"
            type="email"
            label={messages.auth.fields.email}
            placeholder={messages.auth.fields.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[40px] py-2 text-sm"
            autoComplete="email"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PasswordInput
            appearance="editorial"
            label={messages.auth.fields.password}
            placeholder={messages.auth.fields.passwordPlaceholder}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            showPasswordLabel={messages.auth.fields.showPassword}
            hidePasswordLabel={messages.auth.fields.hidePassword}
            className="min-h-[40px] py-2 text-sm"
            autoComplete="new-password"
            required
          />

          <PasswordInput
            appearance="editorial"
            label={messages.auth.fields.confirmPassword}
            placeholder={messages.auth.fields.confirmPasswordPlaceholder}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            showPasswordLabel={messages.auth.fields.showPassword}
            hidePasswordLabel={messages.auth.fields.hidePassword}
            className="min-h-[40px] py-2 text-sm"
            autoComplete="new-password"
            required
          />
        </div>

        <div className="w-full">
          <div
            role="progressbar"
            aria-label="Password strength"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${activeBarColor}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div
            aria-live="polite"
            className="mt-1.5 flex min-h-[16px] items-center justify-between gap-2 text-xs"
          >
            <span className={statusToneClass}>
              {password.length === 0
                ? messages.auth.passwordStrength.emptyHint
                : passedCount === 5
                  ? messages.auth.passwordStrength.strong
                  : `${messages.auth.passwordStrength.missingPrefix} ${missingLabels.join(', ')}`}
            </span>

            {password.length > 0 && (
              <span className={`shrink-0 font-medium ${statusToneClass}`}>{statusLabel}</span>
            )}
          </div>
        </div>

        <Button
          type="submit"
          className="mt-1 w-full rounded-xl transition-all duration-200"
          isLoading={isSubmitting}
        >
          <span>{messages.auth.register.submit}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>

        <p className="text-center text-xs text-text-secondary sm:text-sm">
          {messages.auth.register.hasAccount}{' '}
          <Link href="/login" className="font-medium text-accent hover:underline">
            {messages.auth.register.loginLink}
          </Link>
        </p>
      </form>
    </div>
  );
}
