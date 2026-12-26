'use client';

import { ArrowRight, Compass, MapPin, ShieldAlert, X } from 'lucide-react';
import Link from 'next/link';
import { useI18n } from '@/components/providers/I18nProvider';
import { toCloudinaryThumbnailUrl } from '@/lib/cloudinary';
import type { MapPinItem } from '@/types/story';

export interface MapPreviewCardProps {
  pin: MapPinItem;
  onClose: () => void;
}

export function MapPreviewCard({ pin, onClose }: MapPreviewCardProps) {
  const { locale, messages } = useI18n();
  const categoryName = locale === 'id' ? pin.category.nameId : pin.category.nameEn;
  const previewThumb = toCloudinaryThumbnailUrl(
    pin.thumbnailUrl,
    'w_320,h_240,c_fill,q_auto,f_auto',
  );

  return (
    <article
      data-testid="map-preview-card"
      className="animate-page-enter absolute bottom-4 left-4 right-4 z-[450] overflow-hidden rounded-card border border-border-subtle bg-surface shadow-md sm:right-auto sm:w-[340px]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={messages.storyMap.closePreview}
        className="absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="relative h-32 w-full bg-subtle">
        {previewThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewThumb}
            alt={pin.title}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">
            <Compass className="h-8 w-8" aria-hidden="true" />
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pr-10">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-glass px-2.5 py-1 text-[11px] font-medium text-text-primary backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: pin.category.colorHex }}
              aria-hidden="true"
            />
            <span>{categoryName}</span>
          </span>

          {pin.locationPrivacy === 'APPROXIMATE' && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-glass px-2.5 py-1 text-[11px] font-medium text-text-secondary backdrop-blur-md">
              <ShieldAlert className="h-3 w-3 text-accent" aria-hidden="true" />
              <span>{messages.storyMap.approximateArea}</span>
            </span>
          )}
        </div>
      </div>

      <div className="p-3.5">
        <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug text-text-primary">
          {pin.title}
        </h3>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-text-secondary">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate">{pin.locationName}</span>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
          <span className="truncate text-xs text-text-muted">@{pin.author.username}</span>

          <Link
            href={`/story/${pin.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span>{messages.storyMap.readStory}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
