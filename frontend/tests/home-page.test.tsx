import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from './mocks/server';

const { pushMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/map/StoryMap', () => ({
  StoryMap: function MockStoryMap({
    search,
    category,
    onBoundsChange,
  }: {
    search?: string;
    category?: string;
    onBoundsChange?: (bounds: {
      south: number;
      west: number;
      north: number;
      east: number;
    }) => void;
  }) {
    return (
      <div data-testid="mock-story-map" data-search={search ?? ''} data-category={category ?? ''}>
        <button
          type="button"
          onClick={() =>
            onBoundsChange?.({
              south: -7.2,
              west: 107.4,
              north: -6.7,
              east: 107.9,
            })
          }
        >
          Mock Pan Map
        </button>
      </div>
    );
  },
}));

import { HomeExplorer } from '@/components/home/HomeExplorer';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import type { StoryItem } from '@/types/story';

function makeStory(id: string, title: string, slug = 'travel'): StoryItem {
  return {
    id,
    title,
    content: `Cerita perjalanan lengkap mengenai ${title} dengan suasana hangat.`,
    locationName: 'Bandung, Jawa Barat',
    locationPrivacy: 'EXACT',
    displayLat: -6.9175,
    displayLng: 107.6191,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    author: {
      id: 'u-1',
      username: 'nadiaputri',
      name: 'Nadia Putri',
      avatarUrl: null,
    },
    category: {
      id: slug === 'culinary' ? 'cat-2' : 'cat-1',
      slug,
      nameId: slug === 'culinary' ? 'Kuliner' : 'Perjalanan',
      nameEn: slug === 'culinary' ? 'Culinary' : 'Travel',
      colorHex: slug === 'culinary' ? '#C85A32' : '#3A7359',
      iconName: 'compass',
    },
    photos: [
      {
        id: `p-${id}`,
        imageUrl: `https://res.cloudinary.com/demo/image/upload/v1/${id}.webp`,
        sortOrder: 0,
      },
    ],
    coverUrl: `https://res.cloudinary.com/demo/image/upload/v1/${id}.webp`,
    likesCount: 14,
    commentsCount: 3,
  };
}

let intersectionCallback: IntersectionObserverCallback | null = null;

function renderHome(ui: ReactNode) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>{ui}</ToastProvider>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('Home Page Explorer (Guest, Filters, Map Bounds & Infinite Scroll)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    intersectionCallback = null;

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '0px';
      readonly thresholds = [0];
      constructor(cb: IntersectionObserverCallback) {
        intersectionCallback = cb;
      }
      disconnect = vi.fn();
      observe = vi.fn();
      takeRecords = vi.fn(() => []);
      unobserve = vi.fn();
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    server.use(
      http.get('http://localhost:5000/api/v1/categories', () => {
        return HttpResponse.json({
          success: true,
          data: {
            categories: [
              {
                id: 'cat-1',
                slug: 'travel',
                nameId: 'Perjalanan',
                nameEn: 'Travel',
                colorHex: '#3A7359',
                iconName: 'compass',
              },
              {
                id: 'cat-2',
                slug: 'culinary',
                nameId: 'Kuliner',
                nameEn: 'Culinary',
                colorHex: '#C85A32',
                iconName: 'utensils',
              },
            ],
          },
        });
      }),
    );
  });

  it('allows Guest access, syncs search/category/sort/bounds, and resets to page 1', async () => {
    const user = userEvent.setup();
    const seenRequests: Array<{
      page: string | null;
      search: string | null;
      category: string | null;
      sort: string | null;
      bounds: string | null;
    }> = [];

    server.use(
      http.get('http://localhost:5000/api/v1/stories', ({ request }) => {
        const url = new URL(request.url);
        const params = {
          page: url.searchParams.get('page'),
          search: url.searchParams.get('search'),
          category: url.searchParams.get('category'),
          sort: url.searchParams.get('sort'),
          bounds: url.searchParams.get('bounds'),
        };
        seenRequests.push(params);

        if (params.search === 'Kosong') {
          return HttpResponse.json({
            success: true,
            data: [],
            meta: { page: 1, limit: 12, total: 0, hasMore: false },
          });
        }

        const stories =
          params.category === 'culinary'
            ? [makeStory('s-2', 'Bakmi Braga', 'culinary')]
            : [makeStory('s-1', 'Senja di Punclut', 'travel')];

        return HttpResponse.json({
          success: true,
          data: stories,
          meta: { page: 1, limit: 12, total: stories.length, hasMore: false },
        });
      }),
    );

    renderHome(<HomeExplorer />);

    expect(screen.getByText('Cerita dari Peta')).toBeInTheDocument();
    expect(await screen.findByText('Senja di Punclut')).toBeInTheDocument();
    expect(screen.getByTestId('map-story-count-badge')).toHaveTextContent('ARSIP · 1 CERITA');
    expect(screen.getByTestId('story-card-s-1').querySelector('a')).toHaveAttribute(
      'href',
      '/story/s-1',
    );

    // Filter by category pill -> resets to page=1
    const culinaryPill = await screen.findByRole('button', { name: 'Kuliner' });
    await user.click(culinaryPill);
    expect(await screen.findByText('Bakmi Braga')).toBeInTheDocument();
    expect(seenRequests.at(-1)).toMatchObject({ page: '1', category: 'culinary' });

    // Change sort -> resets to page=1
    await user.selectOptions(screen.getByLabelText(/urutkan cerita/i), 'trending');
    await waitFor(() => {
      expect(seenRequests.at(-1)).toMatchObject({ page: '1', sort: 'trending' });
    });

    // Pan map -> triggers bounds filter & resets to page=1
    await user.click(screen.getByRole('button', { name: 'Mock Pan Map' }));
    await waitFor(() => {
      expect(seenRequests.at(-1)).toMatchObject({
        page: '1',
        bounds: '-7.2,107.4,-6.7,107.9',
      });
    });

    // Search -> empty state -> Reset Filter restores stories
    const searchInput = screen.getByPlaceholderText(/cari judul/i);
    await user.type(searchInput, 'Kosong');
    expect(await screen.findByText(/belum ada cerita di area ini/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset filter/i }));
    expect(await screen.findByText('Senja di Punclut')).toBeInTheDocument();
  });

  it('loads next batch via Infinite Scroll without duplicates and supports batch retry & initial error retry', async () => {
    const user = userEvent.setup();
    let failInitial = true;
    let failPage2 = true;

    server.use(
      http.get('http://localhost:5000/api/v1/stories', ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page') ?? '1');

        if (page === 1 && failInitial) {
          return HttpResponse.json(
            { success: false, error: { code: 'SERVER_ERROR', message: 'Failed' } },
            { status: 500 },
          );
        }

        if (page === 1) {
          return HttpResponse.json({
            success: true,
            data: [makeStory('s-1', 'Cerita Pertama')],
            meta: { page: 1, limit: 12, total: 2, hasMore: true },
          });
        }

        if (page === 2 && failPage2) {
          return HttpResponse.json(
            { success: false, error: { code: 'SERVER_ERROR', message: 'Batch failed' } },
            { status: 500 },
          );
        }

        // Include duplicate s-1 to verify deduplication + new s-2
        return HttpResponse.json({
          success: true,
          data: [makeStory('s-1', 'Cerita Pertama'), makeStory('s-2', 'Cerita Kedua')],
          meta: { page: 2, limit: 12, total: 2, hasMore: false },
        });
      }),
    );

    renderHome(<HomeExplorer />);

    // Initial error state -> retry succeeds
    expect(await screen.findByRole('alert')).toHaveTextContent(/gagal memuat daftar cerita/i);
    failInitial = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(await screen.findByText('Cerita Pertama')).toBeInTheDocument();

    // Trigger IntersectionObserver for page 2 -> fails -> retry succeeds without duplicate s-1
    await act(async () => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(await screen.findByText(/gagal memuat cerita berikutnya/i)).toBeInTheDocument();
    failPage2 = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByText('Cerita Kedua')).toBeInTheDocument();
    expect(screen.getAllByText('Cerita Pertama')).toHaveLength(1);
    expect(screen.getByText(/kamu telah melihat semua cerita di area ini/i)).toBeInTheDocument();
  });
});
