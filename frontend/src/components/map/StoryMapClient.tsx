'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { MapPreviewCard } from '@/components/map/MapPreviewCard';
import { createClusterIcon, createPhotoPinIcon } from '@/components/map/PhotoPinMarker';
import { useI18n } from '@/components/providers/I18nProvider';
import { useToast } from '@/components/ui/Toast';
import { getMapPinsApi } from '@/lib/api/stories.api';
import { formatBoundsParam, type MapBounds } from '@/lib/cloudinary';
import { OSM_TILE_ATTRIBUTION, OSM_TILE_URL } from '@/lib/map-tiles';
import type { MapPinItem } from '@/types/story';

const DEFAULT_CENTER: [number, number] = [-2.5489, 118.0149];
const DEFAULT_ZOOM = 5;
const MOVEEND_DEBOUNCE_MS = 450;
const APPROXIMATE_RADIUS_METERS = 2000;

export interface StoryMapProps {
  initialPins?: MapPinItem[];
  search?: string;
  category?: string;
  center?: [number, number];
  zoom?: number;
  className?: string;
  variant?: 'card' | 'full-bleed';
  lockScrollZoom?: boolean;
  disableScrollZoom?: boolean;
  onBoundsChange?: (bounds: MapBounds) => void;
  onPinsChange?: (pins: MapPinItem[]) => void;
}

function extractBounds(map: L.Map): MapBounds {
  const b = map.getBounds();
  return {
    south: Number(b.getSouth().toFixed(6)),
    west: Number(b.getWest().toFixed(6)),
    north: Number(b.getNorth().toFixed(6)),
    east: Number(b.getEast().toFixed(6)),
  };
}

interface MapInteractionControllerProps {
  isScrollUnlocked: boolean;
  onMoveEnd: (bounds: MapBounds) => void;
  onMapReady: (map: L.Map) => void;
}

function MapInteractionController({
  isScrollUnlocked,
  onMoveEnd,
  onMapReady,
}: MapInteractionControllerProps) {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  useEffect(() => {
    if (
      typeof ResizeObserver === 'undefined' ||
      typeof map.getContainer !== 'function' ||
      typeof map.invalidateSize !== 'function'
    ) {
      return;
    }

    const container = map.getContainer();
    if (!container) return;

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (typeof map.getContainer !== 'function') return;
    const container = map.getContainer();
    if (!container) return;

    const handleDblClick = (event: MouseEvent) => {
      if (event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        map.zoomOut();
      }
    };

    container.addEventListener('dblclick', handleDblClick, true);
    return () => {
      container.removeEventListener('dblclick', handleDblClick, true);
    };
  }, [map]);

  useEffect(() => {
    if (isScrollUnlocked) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [isScrollUnlocked, map]);

  useMapEvents({
    moveend() {
      onMoveEnd(extractBounds(map));
    },
  });

  return null;
}

interface PinClusterLayerProps {
  pins: MapPinItem[];
  selectedPinId: string | null;
  onSelectPin: (pin: MapPinItem) => void;
}

function PinClusterLayer({ pins, selectedPinId, onSelectPin }: PinClusterLayerProps) {
  const map = useMap();
  const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);

  useEffect(() => {
    const group = new MarkerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
      iconCreateFunction: createClusterIcon,
    });
    clusterGroupRef.current = group;
    map.addLayer(group as unknown as L.Layer);

    return () => {
      map.removeLayer(group as unknown as L.Layer);
      clusterGroupRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const group = clusterGroupRef.current;
    if (!group) return;

    group.clearLayers();

    const markers = pins.map((pin) => {
      const marker = L.marker([pin.displayLat, pin.displayLng], {
        icon: createPhotoPinIcon(pin, pin.id === selectedPinId),
        title: pin.title,
      });

      marker.on('click', () => {
        onSelectPin(pin);
      });

      return marker;
    });

    group.addLayers(markers);
  }, [onSelectPin, pins, selectedPinId]);

  return null;
}

export default function StoryMapClient({
  initialPins,
  search,
  category,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  className = 'h-[55vh] min-h-[420px] max-h-[560px] w-full',
  variant = 'card',
  lockScrollZoom = false,
  disableScrollZoom = false,
  onBoundsChange,
  onPinsChange,
}: StoryMapProps) {
  const { messages } = useI18n();
  const { showToast } = useToast();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const lastPinchZoomAtRef = useRef<number>(0);
  const currentBoundsRef = useRef<MapBounds | null>(null);

  const [pins, setPins] = useState<MapPinItem[]>(initialPins ?? []);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const isScrollUnlocked = !disableScrollZoom && !lockScrollZoom;
  const [showScrollHint, setShowScrollHint] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform ?? '');

  const selectedPin = useMemo(
    () => pins.find((pin) => pin.id === selectedPinId) ?? null,
    [pins, selectedPinId],
  );

  const approximatePins = useMemo(
    () => pins.filter((pin) => pin.locationPrivacy === 'APPROXIMATE'),
    [pins],
  );

  useEffect(() => {
    if (initialPins) {
      setPins(initialPins);
    }
  }, [initialPins]);

  const fetchPinsForBounds = useCallback(
    async (bounds?: MapBounds) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsRefreshing(true);

      try {
        const fetched = await getMapPinsApi(
          {
            bounds: bounds ? formatBoundsParam(bounds) : undefined,
            search: search?.trim() || undefined,
            category: category?.trim() || undefined,
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setPins(fetched);
          onPinsChange?.(fetched);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          // Keep existing pins if refresh fails silently
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsRefreshing(false);
        }
      }
    },
    [category, onPinsChange, search],
  );

  // Re-fetch pins when search/category filters change
  useEffect(() => {
    void fetchPinsForBounds(currentBoundsRef.current ?? undefined);
  }, [fetchPinsForBounds]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleDebouncedMoveEnd = useCallback(
    (nextBounds: MapBounds) => {
      currentBoundsRef.current = nextBounds;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        onBoundsChange?.(nextBounds);
        void fetchPinsForBounds(nextBounds);
      }, MOVEEND_DEBOUNCE_MS);
    },
    [fetchPinsForBounds, onBoundsChange],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || disableScrollZoom || !lockScrollZoom) return;

    const handleNativeWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const now = Date.now();
        if (now - lastPinchZoomAtRef.current >= 140) {
          const map = mapInstanceRef.current;
          if (map) {
            if (event.deltaY < 0) {
              map.zoomIn();
            } else if (event.deltaY > 0) {
              map.zoomOut();
            }
          }
          lastPinchZoomAtRef.current = now;
        }
        setShowScrollHint(false);
        return;
      }

      setShowScrollHint(true);
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      hintTimerRef.current = window.setTimeout(() => {
        hintTimerRef.current = null;
        setShowScrollHint(false);
      }, 1500);
    };

    container.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleNativeWheel);
    };
  }, [disableScrollZoom, lockScrollZoom]);

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast(messages.storyMap.gpsUnsupported, 'error');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const map = mapInstanceRef.current;
        if (map) {
          map.setView([position.coords.latitude, position.coords.longitude], 13, {
            animate: true,
          });
        }
      },
      () => {
        setIsLocating(false);
        showToast(messages.storyMap.gpsFailed, 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div
      ref={containerRef}
      data-testid="story-map-container"
      aria-label={messages.storyMap.mapRegionLabel}
      onMouseLeave={() => {
        setShowScrollHint(false);
      }}
      className={`relative overflow-hidden bg-subtle ${
        variant === 'full-bleed'
          ? 'border-b border-border-subtle/90'
          : 'rounded-card border border-border-subtle shadow-sm'
      } ${className}`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        zoomControl={false}
        scrollWheelZoom={isScrollUnlocked}
        doubleClickZoom={true}
        boxZoom={true}
        keyboard={true}
        touchZoom={true}
        className="storymap-leaflet z-0 h-full w-full"
      >
        <TileLayer attribution={OSM_TILE_ATTRIBUTION} url={OSM_TILE_URL} maxZoom={19} />

        <MapInteractionController
          isScrollUnlocked={isScrollUnlocked}
          onMoveEnd={handleDebouncedMoveEnd}
          onMapReady={(map) => {
            mapInstanceRef.current = map;
            currentBoundsRef.current = extractBounds(map);
          }}
        />

        <PinClusterLayer
          pins={pins}
          selectedPinId={selectedPinId}
          onSelectPin={(pin) => setSelectedPinId(pin.id)}
        />

        {approximatePins.map((pin) => (
          <Circle
            key={`approx-${pin.id}`}
            center={[pin.displayLat, pin.displayLng]}
            radius={APPROXIMATE_RADIUS_METERS}
            pathOptions={{
              color: pin.category.colorHex || '#3A7359',
              fillColor: pin.category.colorHex || '#3A7359',
              fillOpacity: 0.14,
              weight: 1.5,
              dashArray: '5 5',
            }}
          />
        ))}
      </MapContainer>

      {/* Top-right subtle area refreshing badge */}
      {isRefreshing && (
        <div
          role="status"
          className="pointer-events-none absolute right-3 top-3 z-[420] inline-flex items-center gap-2 rounded-md border border-[var(--atlas-paper-border)] bg-[var(--atlas-paper-bg)] px-3 py-1.5 text-xs font-medium text-text-secondary shadow-sm sm:right-4"
        >
          <span
            className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-accent border-t-transparent"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{messages.storyMap.refreshingArea}</span>
        </div>
      )}

      {/* Bottom-right Zoom (+ / -) & GPS Controls above Leaflet attribution */}
      <div className="absolute bottom-10 right-3 z-[420] flex flex-col gap-2 sm:bottom-9 sm:right-4">
        <div className="flex flex-col divide-y divide-[var(--atlas-paper-border)] overflow-hidden rounded-md border border-[var(--atlas-paper-border)] bg-[var(--atlas-paper-bg)] shadow-sm">
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            aria-label={messages.storyMap.zoomIn}
            className="inline-flex h-11 w-11 items-center justify-center text-text-primary transition-colors hover:bg-[var(--atlas-paper-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            aria-label={messages.storyMap.zoomOut}
            className="inline-flex h-11 w-11 items-center justify-center text-text-primary transition-colors hover:bg-[var(--atlas-paper-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLocateMe}
          disabled={isLocating}
          aria-label={isLocating ? messages.storyMap.locating : messages.storyMap.myLocation}
          title={isLocating ? messages.storyMap.locating : messages.storyMap.myLocation}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--atlas-paper-border)] bg-[var(--atlas-paper-bg)] text-text-primary shadow-sm transition-colors hover:bg-[var(--atlas-paper-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
        >
          <LocateFixed
            className={`h-4 w-4 ${isLocating ? 'animate-pulse text-accent' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Scroll-zoom lock hint overlay (bottom-center, non-blocking) */}
      {showScrollHint && (
        <div
          role="status"
          data-testid="scroll-zoom-hint"
          className="pointer-events-none absolute bottom-3 left-1/2 z-[430] -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--atlas-paper-border)] bg-[var(--atlas-paper-bg)] px-3.5 py-1.5 text-xs font-medium text-text-primary shadow-sm"
        >
          {isMac ? messages.storyMap.scrollZoomHintMac : messages.storyMap.scrollZoomHint}
        </div>
      )}

      {/* Mini Preview Card on Pin Click */}
      {selectedPin && (
        <MapPreviewCard pin={selectedPin} onClose={() => setSelectedPinId(null)} />
      )}
    </div>
  );
}
