'use client';

import { LocateFixed, Lock, MapPin, Shield } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState, type ReactNode } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import type { LocationPrivacy } from '@/types/story';

const LocationPickerMap = dynamic(() => import('./LocationPickerMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-xl sm:h-[340px]" />,
});

export interface LocationPickerProps {
  lat: number | null;
  lng: number | null;
  locationName: string;
  privacy: LocationPrivacy;
  locationError?: string;
  eyebrow?: string;
  mobileStepBadge?: ReactNode;
  disabled?: boolean;
  isComplete?: boolean;
  lockedMessage?: string;
  onChangeCoordinates: (lat: number, lng: number) => void;
  onChangeLocationName: (name: string) => void;
  onChangePrivacy: (privacy: LocationPrivacy) => void;
}

async function reverseGeocodeNominatim(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
      {
        headers: {
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        village?: string;
        town?: string;
        city?: string;
        state?: string;
        country?: string;
      };
    };

    const addr = data.address;
    if (addr) {
      const locality = addr.suburb || addr.village || addr.town || addr.city;
      const region = addr.city && addr.city !== locality ? addr.city : addr.state;
      const parts = [locality, region, addr.country].filter(Boolean);
      if (parts.length > 0) {
        return parts.slice(0, 3).join(', ');
      }
    }

    return data.display_name ? data.display_name.split(',').slice(0, 3).join(',').trim() : null;
  } catch {
    return null;
  }
}

export function LocationPicker({
  lat,
  lng,
  locationName,
  privacy,
  locationError,
  eyebrow,
  mobileStepBadge,
  disabled = false,
  isComplete = false,
  lockedMessage,
  onChangeCoordinates,
  onChangeLocationName,
  onChangePrivacy,
}: LocationPickerProps) {
  const { messages } = useI18n();
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleSelectPoint = async (nextLat: number, nextLng: number) => {
    setGpsError(null);
    onChangeCoordinates(nextLat, nextLng);
    const resolvedName = await reverseGeocodeNominatim(nextLat, nextLng);
    if (resolvedName) {
      onChangeLocationName(resolvedName);
    }
  };

  const handleUseGps = () => {
    setGpsError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError(messages.storyForm.validation.gpsUnsupported);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        void handleSelectPoint(nextLat, nextLng).finally(() => {
          setIsLocating(false);
        });
      },
      () => {
        setIsLocating(false);
        setGpsError(messages.storyForm.validation.gpsFailed);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <section
      className={`py-4 transition-opacity duration-300 sm:py-6 ${
        disabled ? 'opacity-55' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {eyebrow && (
            <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-accent/80">
              {eyebrow}
            </p>
          )}
          <h2 className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
            {mobileStepBadge}
            <MapPin className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{messages.storyForm.locationSection}</span>
          </h2>
          <p className="mt-1 text-xs text-text-secondary">{messages.storyForm.mapHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {disabled && lockedMessage && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lockedMessage}</span>
            </span>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            isLoading={isLocating}
            onClick={handleUseGps}
            className="shrink-0"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            <span>{isLocating ? messages.storyForm.locating : messages.storyForm.useGps}</span>
          </Button>
        </div>
      </div>

      <div
        className={`mt-3.5 ml-1 space-y-4 border-l-2 pl-4 transition-colors duration-300 sm:pl-5 ${
          disabled ? 'pointer-events-none select-none' : ''
        }`}
        style={{
          borderColor: isComplete
            ? 'var(--chapter-guide-border-done)'
            : 'var(--chapter-guide-border)',
        }}
      >
        {gpsError && (
          <p role="alert" className="text-xs text-status-danger">
            {gpsError}
          </p>
        )}

        <div className="relative w-full max-w-full overflow-hidden rounded-2xl border border-border-subtle shadow-sm">
          <LocationPickerMap
            lat={lat}
            lng={lng}
            privacy={privacy}
            onSelectPoint={(nextLat, nextLng) => void handleSelectPoint(nextLat, nextLng)}
          />

          {lat !== null && lng !== null && (
            <div
              data-testid="map-coordinates-pill"
              className="pointer-events-none absolute bottom-3 left-3 z-[400] flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-border-subtle bg-[var(--map-pill-bg)] px-3 py-1.5 font-mono text-xs text-text-primary shadow-sm backdrop-blur-md"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              <span className="truncate">
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
            </div>
          )}
        </div>

        <Input
          label={messages.storyForm.locationNameLabel}
          placeholder={messages.storyForm.locationNamePlaceholder}
          value={locationName}
          onChange={(e) => onChangeLocationName(e.target.value)}
          error={locationError}
          appearance="journal"
          disabled={disabled}
          required
        />

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
            <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{messages.storyForm.privacyLabel}</span>
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 backdrop-blur-sm transition-colors ${
                privacy === 'EXACT'
                  ? 'border-accent bg-accent-soft/60'
                  : 'border-border-subtle/80 bg-[var(--journal-field-bg)] hover:bg-subtle/70'
              }`}
            >
              <input
                type="radio"
                name="locationPrivacy"
                value="EXACT"
                checked={privacy === 'EXACT'}
                onChange={() => onChangePrivacy('EXACT')}
                disabled={disabled}
                className="mt-1 accent-[var(--accent-primary)]"
              />
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {messages.storyForm.privacyExactTitle}
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {messages.storyForm.privacyExactDesc}
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 backdrop-blur-sm transition-colors ${
                privacy === 'APPROXIMATE'
                  ? 'border-accent bg-accent-soft/60'
                  : 'border-border-subtle/80 bg-[var(--journal-field-bg)] hover:bg-subtle/70'
              }`}
            >
              <input
                type="radio"
                name="locationPrivacy"
                value="APPROXIMATE"
                checked={privacy === 'APPROXIMATE'}
                onChange={() => onChangePrivacy('APPROXIMATE')}
                disabled={disabled}
                className="mt-1 accent-[var(--accent-primary)]"
              />
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {messages.storyForm.privacyApproximateTitle}
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {messages.storyForm.privacyApproximateDesc}
                </p>
              </div>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
