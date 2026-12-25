'use client';

import { ChevronDown, Compass, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LangToggle } from '@/components/layout/LangToggle';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useOptionalAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { AuthUser } from '@/types/user';

export interface NavbarProps {
  user?: AuthUser | null;
  pendingReportsCount?: number;
  onLogout?: () => void | Promise<void>;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

export function Navbar({ user: userProp, pendingReportsCount = 0, onLogout }: NavbarProps) {
  const { messages } = useI18n();
  const auth = useOptionalAuth();
  const router = useRouter();
  const pathname = usePathname();
  const user = userProp !== undefined ? userProp : (auth?.user ?? null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      if (onLogout) {
        await onLogout();
      } else if (auth) {
        await auth.logout();
        router.push('/');
      }
    } finally {
      setIsLoggingOut(false);
      setIsLogoutModalOpen(false);
    }
  };

  if (AUTH_ROUTES.some((route) => pathname === route || pathname?.startsWith(`${route}/`))) {
    return null;
  }

  return (
    <>
      {/* Desktop Sticky Top Navbar (68px) */}
      <header
        className={`animate-navbar-enter sticky top-0 z-40 hidden h-[68px] transition-colors duration-200 md:block ${
          isScrolled
            ? 'border-b border-border-subtle bg-glass backdrop-blur-md'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <div className="grid h-full w-full grid-cols-[1fr_auto_1fr] items-center px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 justify-self-start text-text-primary transition-opacity hover:opacity-85"
          >
            <Compass className="h-6 w-6 text-accent" aria-hidden="true" />
            <span className="font-serif text-xl font-semibold tracking-tight">
              {messages.brand.name}
            </span>
          </Link>

          <nav
            className="flex items-center gap-6 justify-self-center"
            aria-label="Main navigation"
          >
            {user && (
              <Link
                href="/"
                className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
              >
                {messages.nav.home}
              </Link>
            )}
            {user?.role === 'USER' && (
              <Link
                href="/bookmarks"
                className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
              >
                {messages.nav.bookmarks}
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <Link
                href="/admin/moderation"
                className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
              >
                <span>{messages.nav.moderation}</span>
                {pendingReportsCount > 0 && (
                  <span className="rounded-pill bg-status-warning px-2 py-0.5 text-xs font-semibold text-white">
                    {pendingReportsCount}
                  </span>
                )}
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2.5 justify-self-end">
            <LangToggle />
            <ThemeToggle />

            {!user && (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-md px-3.5 text-sm font-medium text-text-primary transition-colors hover:bg-subtle"
                >
                  {messages.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                >
                  {messages.nav.register}
                </Link>
              </>
            )}

            {user?.role === 'USER' && (
              <Link
                href="/add"
                className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
              >
                {messages.nav.writeStory}
              </Link>
            )}

            {user && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  aria-expanded={isDropdownOpen}
                  aria-haspopup="menu"
                  aria-label={messages.nav.accountMenu}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-border-subtle bg-surface pl-1.5 pr-2.5 transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">
                      {getInitials(user.name)}
                    </span>
                  )}
                  <ChevronDown className="h-4 w-4 text-text-secondary" aria-hidden="true" />
                </button>

                {isDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-md border border-border-subtle bg-surface p-1.5 shadow-md"
                  >
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-semibold text-text-primary">{user.name}</p>
                      <p className="truncate text-xs text-text-secondary">@{user.username}</p>
                    </div>
                    <hr className="my-1 border-border-subtle" />
                    <Link
                      href={`/profile/${user.username}`}
                      role="menuitem"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex min-h-[40px] items-center rounded-sm px-3 text-sm text-text-primary hover:bg-subtle"
                    >
                      {messages.nav.profile}
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        setIsLogoutModalOpen(true);
                      }}
                      className="flex min-h-[40px] w-full items-center rounded-sm px-3 text-left text-sm font-medium text-status-danger hover:bg-subtle"
                    >
                      {messages.nav.logout}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Top Bar (56px) */}
      <header className="animate-navbar-enter sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border-subtle bg-glass px-5 backdrop-blur-md sm:px-8 md:hidden">
        <Link href="/" className="flex items-center gap-2 text-text-primary">
          <Compass className="h-5 w-5 text-accent" aria-hidden="true" />
          <span className="font-serif text-lg font-semibold tracking-tight">
            {messages.brand.name}
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <LangToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label={messages.nav.openMenu}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border-subtle bg-surface text-text-primary hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        user={user}
        pendingReportsCount={pendingReportsCount}
        onRequestLogout={() => setIsLogoutModalOpen(true)}
      />

      <ConfirmModal
        isOpen={isLogoutModalOpen}
        title={messages.logoutModal.title}
        description={messages.logoutModal.description}
        confirmLabel={messages.logoutModal.confirm}
        cancelLabel={messages.logoutModal.cancel}
        confirmVariant="danger"
        isLoading={isLoggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setIsLogoutModalOpen(false)}
      />
    </>
  );
}
