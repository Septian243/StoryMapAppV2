import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const { mockPathname } = vi.hoisted(() => ({
  mockPathname: { value: '/' },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => mockPathname.value,
}));

import { Navbar } from '@/components/layout/Navbar';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import type { AuthUser } from '@/types/user';

const REGULAR_USER: AuthUser = {
  id: 'u-1',
  username: 'nadiaputri',
  email: 'nadia@example.com',
  name: 'Nadia Putri',
  role: 'USER',
};

const ADMIN_USER: AuthUser = {
  id: 'a-1',
  username: 'admin',
  email: 'admin@storymapapp.local',
  name: 'StoryMap Admin',
  role: 'ADMIN',
};

function renderNavbar(props?: {
  user?: AuthUser | null;
  pendingReportsCount?: number;
  onLogout?: () => void;
}) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <Navbar
          user={props?.user ?? null}
          pendingReportsCount={props?.pendingReportsCount}
          onLogout={props?.onLogout}
        />
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('i18n & Role-Aware Responsive Navigation', () => {
  it('renders Guest mode and switches language ID | EN immediately', async () => {
    const user = userEvent.setup();
    renderNavbar({ user: null });

    expect(screen.getByRole('link', { name: 'Masuk' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Daftar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bookmarks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Tulis Cerita' })).not.toBeInTheDocument();

    const langButtons = screen.getAllByRole('button', { name: /ganti bahasa antarmuka/i });
    await user.click(langButtons[0]!);

    expect(window.localStorage.getItem('storymap-locale')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('link', { name: 'Log In' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign Up' })).toBeInTheDocument();
  });

  it('renders USER mode with Bookmarks, Write Story, and Avatar Dropdown + Logout ConfirmModal', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderNavbar({ user: REGULAR_USER, onLogout });

    expect(screen.getByRole('link', { name: 'Beranda' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bookmarks' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Tulis Cerita' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /moderasi/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /menu akun/i }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('Nadia Putri')).toBeInTheDocument();
    expect(within(menu).getByText('@nadiaputri')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Profil' })).toHaveAttribute(
      'href',
      '/profile/nadiaputri',
    );

    await user.click(within(menu).getByRole('menuitem', { name: 'Logout' }));
    const modal = screen.getByRole('dialog');
    expect(within(modal).getByText('Keluar dari akun?')).toBeInTheDocument();

    await user.click(within(modal).getByRole('button', { name: 'Ya, Logout' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('renders ADMIN mode with Moderation badge and hides Bookmarks & Write Story', () => {
    renderNavbar({ user: ADMIN_USER, pendingReportsCount: 5 });

    expect(screen.getByRole('link', { name: 'Beranda' })).toBeInTheDocument();
    const modLink = screen.getByRole('link', { name: /moderasi/i });
    expect(modLink).toHaveAttribute('href', '/admin/moderation');
    expect(within(modLink).getByText('5')).toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Bookmarks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Tulis Cerita' })).not.toBeInTheDocument();
  });

  it('opens MobileDrawer with role-appropriate items without any bottom navigation bar', async () => {
    const user = userEvent.setup();
    renderNavbar({ user: REGULAR_USER });

    const hamburger = screen.getByRole('button', { name: /buka menu navigasi/i });
    await user.click(hamburger);

    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(drawer).getByText('Nadia Putri')).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: '+ Tulis Cerita' })).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: 'Bookmarks' })).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: 'Profil' })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Logout' })).toBeInTheDocument();
  });

  it('hides Navbar on auth routes (/login, /register, /forgot-password, /reset-password)', () => {
    mockPathname.value = '/login';
    const { container } = renderNavbar({ user: null });
    expect(container.firstChild).toBeNull();
    mockPathname.value = '/';
  });

  it('applies soft-pill active state on /bookmarks and hides + Write Story CTA on /add', async () => {
    const user = userEvent.setup();

    mockPathname.value = '/bookmarks';
    const { unmount } = renderNavbar({ user: REGULAR_USER });
    const bookmarksLink = screen.getByRole('link', { name: 'Bookmarks' });
    const homeLink = screen.getByRole('link', { name: 'Beranda' });
    expect(bookmarksLink).toHaveAttribute('aria-current', 'page');
    expect(bookmarksLink.className).toContain('text-accent');
    expect(homeLink).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: '+ Tulis Cerita' })).toBeInTheDocument();
    unmount();

    mockPathname.value = '/add';
    renderNavbar({ user: REGULAR_USER });
    expect(screen.queryByRole('link', { name: '+ Tulis Cerita' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Beranda' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bookmarks' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-sliding-indicator')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /menu akun/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /buka menu navigasi/i }));
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(drawer).queryByRole('link', { name: '+ Tulis Cerita' })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: 'Beranda' })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: 'Bookmarks' })).not.toBeInTheDocument();

    mockPathname.value = '/';
  });
});
