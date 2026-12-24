import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from './mocks/server';

const { pushMock, replaceMock, mockState } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  mockState: {
    pathname: '/add',
    searchParams: new URLSearchParams(),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
  usePathname: () => mockState.pathname,
  useSearchParams: () => mockState.searchParams,
}));

import ForgotPasswordPage from '@/app/(auth)/forgot-password/page';
import LoginPage from '@/app/(auth)/login/page';
import RegisterPage from '@/app/(auth)/register/page';
import ResetPasswordPage from '@/app/(auth)/reset-password/page';
import { AuthCardLayout } from '@/components/auth/AuthCardLayout';
import { RouteGuard } from '@/components/auth/RouteGuard';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { TOKEN_STORAGE_KEY } from '@/lib/api';

function renderWithProviders(ui: ReactNode) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>{ui}</AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('Auth Pages & Role Route Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.pathname = '/add';
    mockState.searchParams = new URLSearchParams();
  });

  it('shows redirect notice on /login, handles 401 error, and stores token on successful login', async () => {
    const user = userEvent.setup();
    mockState.searchParams = new URLSearchParams('redirect=/bookmarks');

    server.use(
      http.post('http://localhost:5000/api/v1/auth/login', async ({ request }) => {
        const body = (await request.json()) as { identifier: string; password: string };
        if (body.password !== 'Password123!') {
          return HttpResponse.json(
            {
              success: false,
              error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email/username or password' },
            },
            { status: 401 },
          );
        }
        return HttpResponse.json({
          success: true,
          data: {
            token: 'jwt-token-user',
            user: {
              id: 'u-1',
              username: 'nadiaputri',
              email: 'nadia@example.com',
              name: 'Nadia Putri',
              role: 'USER',
            },
          },
        });
      }),
    );

    renderWithProviders(<LoginPage />);

    expect(
      screen.getByText(/silakan masuk terlebih dahulu untuk melanjutkan/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email atau username/i), 'nadiaputri');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass1!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email/username or password',
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(window.localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-token-user');
      expect(replaceMock).toHaveBeenCalledWith('/bookmarks');
    });
  });

  it('registers user, resets form, shows success toast, and navigates to /login with email', async () => {
    const user = userEvent.setup();

    server.use(
      http.post('http://localhost:5000/api/v1/auth/register', () => {
        return HttpResponse.json(
          {
            success: true,
            data: {
              user: {
                id: 'u-2',
                username: 'budi_s',
                email: 'budi@example.com',
                name: 'Budi Santoso',
                role: 'USER',
              },
            },
          },
          { status: 201 },
        );
      }),
    );

    renderWithProviders(<RegisterPage />);

    // Both PasswordInput fields have show/hide toggle buttons
    const toggleButtons = screen.getAllByRole('button', { name: /tampilkan password/i });
    expect(toggleButtons).toHaveLength(2);

    const nameInput = screen.getByLabelText(/nama lengkap/i) as HTMLInputElement;
    const usernameInput = screen.getByLabelText(/username/i) as HTMLInputElement;
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(/konfirmasi password/i) as HTMLInputElement;

    await user.type(nameInput, 'Budi Santoso');
    await user.type(usernameInput, 'budi_s');
    await user.type(emailInput, 'budi@example.com');
    await user.type(passwordInput, 'StrongPass1!');
    await user.type(confirmInput, 'Mismatch1!');

    await user.click(screen.getByRole('button', { name: 'Daftar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/konfirmasi password tidak cocok/i);

    await user.clear(confirmInput);
    await user.type(confirmInput, 'StrongPass1!');
    await user.click(screen.getByRole('button', { name: 'Daftar' }));

    expect(
      await screen.findByText(/pendaftaran berhasil! silakan masuk dengan akun barumu\./i),
    ).toBeInTheDocument();
    expect(nameInput.value).toBe('');
    expect(usernameInput.value).toBe('');
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');
    expect(confirmInput.value).toBe('');
    expect(pushMock).toHaveBeenCalledWith('/login?email=budi%40example.com');
  });

  it('submits forgot-password and reset-password forms cleanly', async () => {
    const user = userEvent.setup();

    server.use(
      http.post('http://localhost:5000/api/v1/auth/forgot-password', () => {
        return HttpResponse.json({ success: true, data: { message: 'ok' } });
      }),
      http.post('http://localhost:5000/api/v1/auth/reset-password', () => {
        return HttpResponse.json({ success: true, data: { message: 'ok' } });
      }),
    );

    const { unmount } = renderWithProviders(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText(/email/i), 'nadia@example.com');
    await user.click(screen.getByRole('button', { name: /kirim tautan reset/i }));
    expect(await screen.findByText(/jika email terdaftar di sistem kami/i)).toBeInTheDocument();
    unmount();

    mockState.searchParams = new URLSearchParams('token=valid-reset-token');
    renderWithProviders(<ResetPasswordPage />);
    await user.type(screen.getByLabelText(/^password baru$/i), 'NewPass123!');
    await user.type(screen.getByLabelText(/konfirmasi password baru/i), 'NewPass123!');
    await user.click(screen.getByRole('button', { name: /simpan password baru/i }));
    expect(await screen.findByText(/password berhasil diperbarui/i)).toBeInTheDocument();
  });

  it('redirects Guest to /login?redirect=/add and ADMIN away from /add to /admin/moderation', async () => {
    // 1. Guest
    mockState.pathname = '/add';
    const { unmount } = renderWithProviders(
      <RouteGuard allowedRoles={['USER']}>
        <div>Protected Add Content</div>
      </RouteGuard>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/login?redirect=%2Fadd');
    });
    expect(screen.queryByText('Protected Add Content')).not.toBeInTheDocument();
    unmount();

    // 2. ADMIN accessing /bookmarks
    vi.clearAllMocks();
    mockState.pathname = '/bookmarks';
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-admin');
    server.use(
      http.get('http://localhost:5000/api/v1/auth/me', () => {
        return HttpResponse.json({
          success: true,
          data: {
            user: {
              id: 'a-1',
              username: 'admin',
              email: 'admin@storymapapp.local',
              name: 'StoryMap Admin',
              role: 'ADMIN',
            },
          },
        });
      }),
    );

    const { unmount: unmountAdmin } = renderWithProviders(
      <RouteGuard allowedRoles={['USER']}>
        <div>Protected Bookmarks Content</div>
      </RouteGuard>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/admin/moderation');
    });
    expect(screen.queryByText('Protected Bookmarks Content')).not.toBeInTheDocument();
    unmountAdmin();

    // 3. USER accessing /add
    vi.clearAllMocks();
    mockState.pathname = '/add';
    window.localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-user');
    server.use(
      http.get('http://localhost:5000/api/v1/auth/me', () => {
        return HttpResponse.json({
          success: true,
          data: {
            user: {
              id: 'u-1',
              username: 'nadiaputri',
              email: 'nadia@example.com',
              name: 'Nadia Putri',
              role: 'USER',
            },
          },
        });
      }),
    );

    renderWithProviders(
      <RouteGuard allowedRoles={['USER']}>
        <div>Protected Add Content</div>
      </RouteGuard>,
    );

    expect(await screen.findByText('Protected Add Content')).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('slides photo overlay smoothly between /login and /register in AuthCardLayout', () => {
    mockState.pathname = '/login';
    const { rerender } = renderWithProviders(
      <AuthCardLayout>
        <div>Form Body</div>
      </AuthCardLayout>,
    );

    expect(screen.getByText('Lanjutkan ceritamu.')).toBeInTheDocument();
    expect(screen.getByTestId('auth-photo-panel').className).toContain(
      'lg:[transform:translate3d(150%,0,0)]',
    );

    mockState.pathname = '/register';
    rerender(
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <AuthCardLayout>
                <div>Form Body</div>
              </AuthCardLayout>
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText('Mulai menulis jejakmu.')).toBeInTheDocument();
    expect(screen.getByTestId('auth-photo-panel').className).toContain(
      'lg:[transform:translate3d(0,0,0)]',
    );
  });
});
