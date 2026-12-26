'use client';

import { ChevronDown, Compass, RefreshCw, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CategoryPillBar } from '@/components/home/CategoryPillBar';
import { MobileBottomSheet } from '@/components/home/MobileBottomSheet';
import { StoryMap, type MapBounds } from '@/components/map/StoryMap';
import { useOptionalAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { StoryCard, StoryCardSkeleton } from '@/components/story/StoryCard';
import { Button } from '@/components/ui/Button';
import { getCategoriesApi } from '@/lib/api/categories.api';
import { listStoriesApi, type StorySort } from '@/lib/api/stories.api';
import { formatBoundsParam } from '@/lib/cloudinary';
import type { Category, StoryItem } from '@/types/story';

const PAGE_LIMIT = 12;

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function HomeExplorer() {
  const { messages } = useI18n();
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const isDesktop = useIsDesktop();

  const [categories, setCategories] = useState<Category[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sort, setSort] = useState<StorySort>('latest');
  const [bounds, setBounds] = useState<MapBounds | null>(null);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    getCategoriesApi()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchBatch = useCallback(
    async (targetPage: number, mode: 'replace' | 'append') => {
      const currentRequestId = ++requestIdRef.current;

      if (mode === 'replace') {
        setIsInitialLoading(true);
        setError(null);
        setLoadMoreError(null);
      } else {
        setIsLoadingMore(true);
        setLoadMoreError(null);
      }

      try {
        const res = await listStoriesApi({
          page: targetPage,
          limit: PAGE_LIMIT,
          search: debouncedSearch || undefined,
          category: selectedCategory || undefined,
          bounds: bounds ? formatBoundsParam(bounds) : undefined,
          sort,
        });

        if (currentRequestId !== requestIdRef.current) return;

        if (mode === 'replace') {
          setStories(res.stories);
        } else {
          setStories((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            const uniqueNew = res.stories.filter((item) => !seen.has(item.id));
            return [...prev, ...uniqueNew];
          });
        }

        setPage(targetPage);
        setHasMore(res.meta.hasMore);
        setTotal(res.meta.total);
      } catch {
        if (currentRequestId !== requestIdRef.current) return;
        if (mode === 'replace') {
          setError(messages.home.loadError);
        } else {
          setLoadMoreError(messages.home.loadMoreError);
        }
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setIsInitialLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [bounds, debouncedSearch, messages.home.loadError, messages.home.loadMoreError, selectedCategory, sort],
  );

  // Reset to page=1 whenever filters or map bounds change
  useEffect(() => {
    void fetchBatch(1, 'replace');
  }, [fetchBatch]);

  const loadNextBatch = useCallback(() => {
    if (isInitialLoading || isLoadingMore || !hasMore || loadMoreError) return;
    void fetchBatch(page + 1, 'append');
  }, [fetchBatch, hasMore, isInitialLoading, isLoadingMore, loadMoreError, page]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadNextBatch();
        }
      },
      { rootMargin: '240px 0px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadNextBatch]);

  const hasActiveFilters = Boolean(debouncedSearch || selectedCategory);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('');
    setSort('latest');
  };

  const renderSortSelect = (compact = false) => (
    <div className="relative shrink-0">
      <select
        aria-label={messages.home.sortLabel}
        value={sort}
        onChange={(e) => setSort(e.target.value as StorySort)}
        className={`appearance-none rounded-pill border border-border-subtle bg-surface pr-9 font-medium text-text-primary transition-colors focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          compact ? 'min-h-[36px] pl-3 text-xs' : 'min-h-[42px] pl-4 text-sm'
        }`}
      >
        <option value="latest">{messages.home.sortLatest}</option>
        <option value="trending">{messages.home.sortTrending}</option>
        <option value="popular">{messages.home.sortPopular}</option>
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
        aria-hidden="true"
      />
    </div>
  );

  const renderFeedContent = (isMobileLayout: boolean) => {
    if (isInitialLoading) {
      return (
        <div
          className={`grid gap-6 ${
            isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {Array.from({ length: isMobileLayout ? 2 : 6 }).map((_, idx) => (
            <StoryCardSkeleton key={idx} />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-card border border-status-danger/30 bg-surface px-6 py-12 text-center shadow-sm"
        >
          <p className="max-w-md text-sm text-text-secondary">{error}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => void fetchBatch(1, 'replace')}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{messages.home.retry}</span>
          </Button>
        </div>
      );
    }

    if (stories.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-card border border-border-subtle bg-surface px-6 py-14 text-center shadow-sm">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-xl font-semibold text-text-primary">
            {messages.home.noStoriesTitle}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            {hasActiveFilters ? messages.home.noStoriesFilteredDesc : messages.home.noStoriesDesc}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <Button type="button" variant="secondary" size="sm" onClick={handleResetFilters}>
                {messages.home.resetFilters}
              </Button>
            )}
            {user?.role === 'USER' && (
              <Link
                href="/add"
                className="inline-flex min-h-[40px] items-center justify-center rounded-pill bg-accent px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
              >
                {messages.home.writeFirstStory}
              </Link>
            )}
          </div>
        </div>
      );
    }

    return (
      <>
        <div
          className={`grid gap-6 ${
            isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {stories.map((story) => (
            <StoryCard key={story.id} story={story} />
          ))}
        </div>

        {/* Infinite Scroll Sentinel & Status */}
        <div ref={sentinelRef} className="mt-8 flex flex-col items-center justify-center py-4">
          {isLoadingMore && (
            <div role="status" className="flex items-center gap-2.5 text-sm text-text-secondary">
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent"
                aria-hidden="true"
              />
              <span>{messages.home.loadingMore}</span>
            </div>
          )}

          {loadMoreError && (
            <div role="alert" className="flex flex-col items-center gap-2 text-center">
              <p className="text-sm text-status-danger">{loadMoreError}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void fetchBatch(page + 1, 'append')}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>{messages.home.retry}</span>
              </Button>
            </div>
          )}

          {!hasMore && !isLoadingMore && !loadMoreError && stories.length > 0 && (
            <p className="text-xs text-text-muted">{messages.home.endOfFeed}</p>
          )}
        </div>
      </>
    );
  };

  if (!isDesktop) {
    return (
      <main className="relative h-[calc(100vh-56px)] w-full overflow-hidden">
        <StoryMap
          search={debouncedSearch}
          category={selectedCategory}
          lockScrollZoom={false}
          onBoundsChange={setBounds}
          className="h-full w-full rounded-none border-0 shadow-none"
        />

        {/* Floating Search & Category Pills over Full-Screen Mobile Map */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[430] space-y-2">
          <div className="pointer-events-auto relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={messages.home.searchPlaceholder}
              aria-label={messages.home.searchPlaceholder}
              className="min-h-[42px] w-full rounded-pill border border-border-subtle bg-glass pl-10 pr-10 text-sm text-text-primary shadow-sm backdrop-blur-md placeholder:text-text-muted focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label={messages.home.clearSearch}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:text-text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="pointer-events-auto">
            <CategoryPillBar
              categories={categories}
              selectedSlug={selectedCategory}
              onSelectCategory={setSelectedCategory}
              compact
            />
          </div>
        </div>

        <MobileBottomSheet storyCount={total || stories.length} headerRight={renderSortSelect(true)}>
          {renderFeedContent(true)}
        </MobileBottomSheet>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-12 pt-4 sm:px-8">
      {/* Desktop Hero Interactive StoryMap */}
      <StoryMap
        search={debouncedSearch}
        category={selectedCategory}
        lockScrollZoom={true}
        onBoundsChange={setBounds}
        className="h-[55vh] min-h-[420px] max-h-[560px] w-full"
      />

      {/* Control Bar: Search, Category Pills & Sort */}
      <section className="mt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={messages.home.searchPlaceholder}
              aria-label={messages.home.searchPlaceholder}
              className="min-h-[44px] w-full rounded-pill border border-border-subtle bg-surface pl-10 pr-10 text-sm text-text-primary shadow-sm placeholder:text-text-muted focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label={messages.home.clearSearch}
                className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-subtle hover:text-text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-xs font-medium text-text-muted">
              {messages.home.storiesInArea.replace('{count}', String(total || stories.length))}
            </span>
            {renderSortSelect(false)}
          </div>
        </div>

        <CategoryPillBar
          categories={categories}
          selectedSlug={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
      </section>

      {/* Uniform StoryCard Grid (3 columns desktop, 2 tablet, 1 mobile) */}
      <section className="mt-6" aria-label={messages.nav.home}>
        {renderFeedContent(false)}
      </section>
    </main>
  );
}
