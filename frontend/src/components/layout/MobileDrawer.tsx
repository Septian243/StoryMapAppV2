'use client';

import { X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import type { AuthUser } from '@/types/user';

export interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user?: AuthUser | null;
  pendingReportsCount?: number;
  onRequestLogout: () => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function MobileDrawer({
  isOpen,
  onClose,
  user,
  pendingReportsCount = 0,
  onRequestLogout,
}: MobileDrawerProps) {
  const { messages } = useI18n();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} />

      <aside className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-border-subtle bg-surface p-5 shadow-md">
        <div className="flex items-center justify-between border-b border-border-subtle pb-4">
          <span className="font-serif text-lg font-semibold text-text-primary">
            {messages.brand.name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={messages.nav.closeMenu}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-text-secondary hover:bg-subtle hover:text-text-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="mt-4 flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {!user && (
            <>
              <Link
                href="/"
                onClick={onClose}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-text-primary hover:bg-subtle"
              >
                {messages.nav.home}
              </Link>
              <hr className="my-2 border-border-subtle" />
              <Link
                href="/login"
                onClick={onClose}
                className="flex min-h-[44px] items-center justify-center rounded-md border border-border-subtle bg-surface px-4 text-sm font-medium text-text-primary hover:bg-subtle"
              >
                {messages.nav.login}
              </Link>
              <Link
                href="/register"
                onClick={onClose}
                className="mt-1 flex min-h-[44px] items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
              >
                {messages.nav.register}
              </Link>
            </>
          )}

          {user && (
            <>
              <div className="flex items-center gap-3 rounded-md bg-subtle p-3">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                    {getInitials(user.name)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">{user.name}</p>
                  <p className="truncate text-xs text-text-secondary">@{user.username}</p>
                </div>
              </div>

              {user.role === 'USER' && (
                <Link
                  href="/add"
                  onClick={onClose}
                  className="mt-3 flex min-h-[44px] items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  {messages.nav.writeStory}
                </Link>
              )}

              <hr className="my-2 border-border-subtle" />

              <Link
                href="/"
                onClick={onClose}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-text-primary hover:bg-subtle"
              >
                {messages.nav.home}
              </Link>

              {user.role === 'USER' && (
                <Link
                  href="/bookmarks"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-text-primary hover:bg-subtle"
                >
                  {messages.nav.bookmarks}
                </Link>
              )}

              {user.role === 'ADMIN' && (
                <Link
                  href="/admin/moderation"
                  onClick={onClose}
                  className="flex min-h-[44px] items-center justify-between rounded-md px-3 text-sm font-medium text-text-primary hover:bg-subtle"
                >
                  <span>{messages.nav.moderation}</span>
                  {pendingReportsCount > 0 && (
                    <span className="rounded-pill bg-status-warning px-2 py-0.5 text-xs font-semibold text-white">
                      {pendingReportsCount}
                    </span>
                  )}
                </Link>
              )}

              <Link
                href={`/profile/${user.username}`}
                onClick={onClose}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-text-primary hover:bg-subtle"
              >
                {messages.nav.profile}
              </Link>

              <hr className="my-2 border-border-subtle" />

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestLogout();
                }}
                className="flex min-h-[44px] w-full items-center rounded-md px-3 text-left text-sm font-medium text-status-danger hover:bg-subtle"
              >
                {messages.nav.logout}
              </button>
            </>
          )}
        </nav>
      </aside>
    </div>
  );
}
