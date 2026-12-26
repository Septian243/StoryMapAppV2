import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock, prefetchMock, mockPathname } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  prefetchMock: vi.fn(),
  mockPathname: { value: '/' },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    prefetch: prefetchMock,
    replace: vi.fn(),
  }),
  usePathname: () => mockPathname.value,
}));

import {
  PageTransitionProvider,
  PageTransitionView,
} from '@/components/providers/PageTransitionProvider';

describe('Global PageTransitionProvider & PageTransitionView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname.value = '/';
  });

  it('plays exit transition on internal link click, prefetches route, blocks double-clicks, and switches cleanly without flash', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <PageTransitionProvider>
        <PageTransitionView>
          <a href="/bookmarks">Bookmarks</a>
        </PageTransitionView>
      </PageTransitionProvider>,
    );

    const view = screen.getByTestId('page-transition-view');
    expect(view).toHaveClass('animate-page-enter');

    const link = screen.getByRole('link', { name: 'Bookmarks' });
    await user.click(link);
    await user.click(link);

    expect(view).toHaveClass('animate-page-exit');
    expect(prefetchMock).toHaveBeenCalledWith('/bookmarks');
    expect(pushMock).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/bookmarks');
    });

    // Simulate Next.js pathname update -> synchronously enters without 1-frame exit flash
    mockPathname.value = '/bookmarks';
    rerender(
      <PageTransitionProvider>
        <PageTransitionView>
          <div>Bookmarks Content</div>
        </PageTransitionView>
      </PageTransitionProvider>,
    );

    const nextView = screen.getByTestId('page-transition-view');
    expect(nextView).toHaveClass('animate-page-enter');
    expect(nextView).not.toHaveClass('animate-page-exit');
  });

  it('skips global exit interception for /login <-> /register swap', async () => {
    const user = userEvent.setup();
    mockPathname.value = '/login';

    render(
      <PageTransitionProvider>
        <PageTransitionView>
          <a href="/register">Register</a>
        </PageTransitionView>
      </PageTransitionProvider>,
    );

    const view = screen.getByTestId('page-transition-view');
    expect(view).not.toHaveClass('animate-page-enter');

    await user.click(screen.getByRole('link', { name: 'Register' }));
    expect(view).not.toHaveClass('animate-page-exit');
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('navigates immediately without exit delay when prefers-reduced-motion is enabled', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      render(
        <PageTransitionProvider>
          <PageTransitionView>
            <a href="/bookmarks">Bookmarks</a>
          </PageTransitionView>
        </PageTransitionProvider>,
      );

      const view = screen.getByTestId('page-transition-view');
      await user.click(screen.getByRole('link', { name: 'Bookmarks' }));
      expect(view).not.toHaveClass('animate-page-exit');
      expect(pushMock).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
