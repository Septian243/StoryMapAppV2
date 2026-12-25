'use client';

import { LocateFixed, MapPin, Shield } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import type { LocationPrivacy } from '@/types/story';

const LocationPickerMap = dynamic(() => import('./LocationPickerMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full rounded-md" />,
});

export interface LocationPickerProps {
  lat: number | null;
  lng: number | null;
  locationName: string;
  privacy: LocationPrivacy;
  locationError?: string;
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
    <section className="space-y-4 rounded-card border border-border-subtle bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{messages.storyForm.locationSection}</span>
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">{messages.storyForm.mapHint}</p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={isLocating}
          onClick={handleUseGps}
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          <span>{isLocating ? messages.storyForm.locating : messages.storyForm.useGps}</span>
        </Button>
      </div>

      {gpsError && (
        <p role="alert" className="text-xs text-status-danger">
          {gpsError}
        </p>
      )}

      <div className="overflow-hidden rounded-md border border-border-subtle">
        <LocationPickerMap
          lat={lat}
          lng={lng}
          privacy={privacy}
          onSelectPoint={(nextLat, nextLng) => void handleSelectPoint(nextLat, nextLng)}
        />
      </div>

      {lat !== null && lng !== null && (
        <p className="font-mono text-xs text-text-muted">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      )}

      <Input
        label={messages.storyForm.locationNameLabel}
        placeholder={messages.storyForm.locationNamePlaceholder}
        value={locationName}
        onChange={(e) => onChangeLocationName(e.target.value)}
        error={locationError}
        required
      />

      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
          <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>{messages.storyForm.privacyLabel}</span>
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
              privacy === 'EXACT'
                ? 'border-accent bg-accent-soft/60'
                : 'border-border-subtle bg-surface hover:bg-subtle'
            }`}
          >
            <input
              type="radio"
              name="locationPrivacy"
              value="EXACT"
              checked={privacy === 'EXACT'}
              onChange={() => onChangePrivacy('EXACT')}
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
            className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
              privacy === 'APPROXIMATE'
                ? 'border-accent bg-accent-soft/60'
                : 'border-border-subtle bg-surface hover:bg-subtle'
            }`}
          >
            <input
              type="radio"
              name="locationPrivacy"
              value="APPROXIMATE"
              checked={privacy === 'APPROXIMATE'}
              onChange={() => onChangePrivacy('APPROXIMATE')}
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
    </section>
  );
}
