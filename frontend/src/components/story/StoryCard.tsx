'use client';

import { Bookmark, Compass, Heart, MessageCircle } from 'lucide-react';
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
      'w_800,h_600,c_fill,q_auto,f_auto',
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
      className="group relative flex flex-col"
    >
      <Link
        href={`/story/${story.id}`}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {/* Frameless 4:3 Editorial Photo */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border-subtle/70 bg-subtle">
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverImage}
              alt={story.title}
              loading="lazy"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted">
              <Compass className="h-9 w-9" aria-hidden="true" />
            </div>
          )}

          {/* Top-Right Quick Bookmark Action (hidden for ADMIN) */}
          {user?.role !== 'ADMIN' && (
            <button
              type="button"
              onClick={handleBookmarkClick}
              aria-label={
                story.isBookmarked ? messages.home.bookmarkedAction : messages.home.bookmarkAction
              }
              aria-pressed={Boolean(story.isBookmarked)}
              className={`absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                story.isBookmarked
                  ? 'border-accent bg-accent text-white'
                  : 'border-[var(--atlas-glass-border)] bg-[var(--atlas-glass-bg)] text-text-primary hover:bg-surface'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${story.isBookmarked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {/* Editorial Typography Below Photo (directly on warm paper canvas) */}
        <div className="flex flex-col pt-3.5">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-text-secondary">
            <span className="shrink-0 text-accent">{categoryName}</span>
            <span aria-hidden="true" className="text-text-muted">
              •
            </span>
            <span className="truncate">{story.locationName}</span>
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-serif text-xl font-semibold leading-snug text-text-primary transition-colors group-hover:text-accent">
            {story.title}
          </h3>

          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-text-secondary">
            {story.content}
          </p>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-border-subtle/60 pt-2.5 text-xs text-text-muted">
            <div className="flex min-w-0 items-center gap-2">
              {story.author.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={story.author.avatarUrl}
                  alt={story.author.name}
                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
                  {getInitials(story.author.name)}
                </span>
              )}
              <span className="truncate font-medium text-text-secondary">{story.author.name}</span>
              {relativeTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{relativeTime}</span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-3">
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
      </Link>
    </article>
  );
}

export function StoryCardSkeleton() {
  return (
    <div data-testid="story-card-skeleton" className="flex flex-col">
      <Skeleton className="aspect-[4/3] w-full rounded-xl" />
      <div className="space-y-2 pt-3.5">
        <Skeleton className="h-3 w-32 rounded" />
        <Skeleton className="h-6 w-4/5 rounded" />
        <Skeleton className="h-4 w-full rounded" />
      </div>
    </div>
  );
}
