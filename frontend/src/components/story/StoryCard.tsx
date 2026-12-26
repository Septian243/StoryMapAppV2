'use client';

import { Bookmark, Compass, Heart, MapPin, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { useOptionalAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import { toCloudinaryThumbnailUrl } from '@/lib/cloudinary';
import { formatRelativeTime } from '@/lib/date';
import type { StoryItem } from '@/types/story';

export interface StoryCardProps {
  story: StoryItem;
  onToggleBookmark?: (storyId: string) => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function StoryCard({ story, onToggleBookmark }: StoryCardProps) {
  const { locale, messages } = useI18n();
  const auth = useOptionalAuth();
  const router = useRouter();
  const user = auth?.user ?? null;

  const categoryName = locale === 'id' ? story.category.nameId : story.category.nameEn;
  const coverImage =
    toCloudinaryThumbnailUrl(
      story.coverUrl ?? story.photos[0]?.imageUrl ?? null,
      'w_720,h_900,c_fill,q_auto,f_auto',
    ) ?? null;

  const relativeTime = formatRelativeTime(story.createdAt, locale, {
    justNow: messages.home.justNow,
    minutesAgo: messages.home.minutesAgo,
    hoursAgo: messages.home.hoursAgo,
    daysAgo: messages.home.daysAgo,
  });

  const handleBookmarkClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent('/')}`);
      return;
    }
    onToggleBookmark?.(story.id);
  };

  return (
    <article
      data-testid={`story-card-${story.id}`}
      className="group relative aspect-[4/5] w-full overflow-hidden rounded-card border border-border-subtle/70 bg-surface shadow-sm transition-shadow duration-300 hover:shadow-md"
    >
      <Link
        href={`/story/${story.id}`}
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {/* Full-bleed Photo Background */}
        <div className="relative h-full w-full bg-subtle">
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverImage}
              alt={story.title}
              loading="lazy"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out md:group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted">
              <Compass className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          {/* Subtle top/bottom vignette for badge contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35"
          />

          {/* Top-Left Category Glass Pill */}
          <span className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-pill border border-white/25 bg-glass px-2.5 py-1 text-xs font-medium text-text-primary shadow-sm backdrop-blur-md">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: story.category.colorHex }}
              aria-hidden="true"
            />
            <span>{categoryName}</span>
          </span>
        </div>

        {/* Top-Right Quick Bookmark Action (hidden for ADMIN) */}
        {user?.role !== 'ADMIN' && (
          <button
            type="button"
            onClick={handleBookmarkClick}
            aria-label={
              story.isBookmarked ? messages.home.bookmarkedAction : messages.home.bookmarkAction
            }
            aria-pressed={Boolean(story.isBookmarked)}
            className={`absolute right-3.5 top-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              story.isBookmarked
                ? 'bg-accent text-white'
                : 'bg-glass text-text-primary hover:bg-surface'
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${story.isBookmarked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}

        {/* Bottom Inverted Curve Panel */}
        <div className="absolute inset-x-0 bottom-0 z-10 rounded-tr-[28px] bg-surface px-4 pb-4 pt-3.5 transition-transform duration-[280ms] ease-out">
          {/* Inverted organic SVG curve at top-left/right transition */}
          <svg
            aria-hidden="true"
            viewBox="0 0 28 28"
            className="pointer-events-none absolute -top-[27px] left-0 h-7 w-7"
          >
            <path d="M0 0 C0 15.464 12.536 28 28 28 L0 28 Z" fill="var(--bg-surface)" />
          </svg>

          {/* Always visible: Title & Location + Relative Time */}
          <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-text-primary">
            {story.title}
          </h3>

          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-text-secondary">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">{story.locationName}</span>
            </span>
            {relativeTime && <span className="shrink-0 text-text-muted">{relativeTime}</span>}
          </div>

          {/* Desktop Hover Slide-Up Details (Always visible compact row on Mobile without excerpt) */}
          <div className="grid grid-rows-[1fr] opacity-100 transition-[grid-template-rows,opacity] duration-[280ms] ease-out md:grid-rows-[0fr] md:opacity-0 md:group-hover:grid-rows-[1fr] md:group-hover:opacity-100">
            <div className="overflow-hidden">
              <p className="mt-2.5 hidden text-xs leading-relaxed text-text-secondary md:line-clamp-3">
                {story.content}
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5 text-xs text-text-secondary">
                <div className="flex min-w-0 items-center gap-2">
                  {story.author.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={story.author.avatarUrl}
                      alt={story.author.name}
                      className="h-5 w-5 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-white">
                      {getInitials(story.author.name)}
                    </span>
                  )}
                  <span className="truncate font-medium text-text-primary">
                    {story.author.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{story.likesCount}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{story.commentsCount}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function StoryCardSkeleton() {
  return (
    <div
      data-testid="story-card-skeleton"
      className="aspect-[4/5] w-full overflow-hidden rounded-card border border-border-subtle/70 bg-surface shadow-sm"
    >
      <Skeleton className="h-full w-full rounded-none" />
    </div>
  );
}
