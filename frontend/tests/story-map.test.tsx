import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from './mocks/server';

const { mockAddLayer, mockRemoveLayer, mockClearLayers, mockAddLayers, mockZoomIn, mockZoomOut } =
  vi.hoisted(() => ({
    mockAddLayer: vi.fn(),
    mockRemoveLayer: vi.fn(),
    mockClearLayers: vi.fn(),
    mockAddLayers: vi.fn(),
    mockZoomIn: vi.fn(),
    mockZoomOut: vi.fn(),
  }));

const { markerClickHandlers } = vi.hoisted(() => ({
  markerClickHandlers: [] as Array<() => void>,
}));

vi.mock('leaflet', () => {
  const markerFn = vi.fn(() => ({
    on: vi.fn((event: string, cb: () => void) => {
      if (event === 'click') {
        markerClickHandlers.push(cb);
      }
    }),
  }));

  return {
    default: {
      divIcon: vi.fn((opts: unknown) => opts),
      marker: markerFn,
    },
    divIcon: vi.fn((opts: unknown) => opts),
    marker: markerFn,
  };
});

vi.mock('leaflet.markercluster', () => ({
  MarkerClusterGroup: vi.fn(() => ({
    clearLayers: mockClearLayers,
    addLayers: mockAddLayers,
  })),
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-leaflet-map">{children}</div>
  ),
  TileLayer: ({ url }: { url: string }) => <div data-testid="mock-tile-layer" data-url={url} />,
  Circle: ({ center, radius }: { center: [number, number]; radius: number }) => (
    <div
      data-testid="mock-approx-circle"
      data-center={center.join(',')}
      data-radius={String(radius)}
    />
  ),
  useMap: () => ({
    addLayer: mockAddLayer,
    removeLayer: mockRemoveLayer,
    zoomIn: mockZoomIn,
    zoomOut: mockZoomOut,
    setView: vi.fn(),
    scrollWheelZoom: {
      enable: vi.fn(),
      disable: vi.fn(),
    },
    getBounds: () => ({
      getSouth: () => -7.5,
      getWest: () => 106.5,
      getNorth: () => -6.1,
      getEast: () => 107.9,
    }),
  }),
  useMapEvents: () => null,
}));

import { MapPreviewCard } from '@/components/map/MapPreviewCard';
import StoryMapClient from '@/components/map/StoryMapClient';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { getMapPinsApi } from '@/lib/api/stories.api';
import { formatBoundsParam, toCloudinaryThumbnailUrl } from '@/lib/cloudinary';
import type { MapPinItem } from '@/types/story';

const SAMPLE_PINS: MapPinItem[] = [
  {
    id: 'pin-1',
    title: 'Kopi Pagi di Braga',
    locationName: 'Jalan Braga, Bandung',
    locationPrivacy: 'EXACT',
    displayLat: -6.9175,
    displayLng: 107.6096,
    thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/v123/braga.webp',
    category: {
      id: 'cat-1',
      slug: 'culinary',
      nameId: 'Kuliner',
      nameEn: 'Culinary',
      colorHex: '#C85A32',
      iconName: 'utensils',
    },
    author: {
      id: 'u-1',
      username: 'nadiaputri',
      name: 'Nadia Putri',
    },
  },
  {
    id: 'pin-2',
    title: 'Lembah Tersembunyi',
    locationName: 'Lembang, Bandung Barat',
    locationPrivacy: 'APPROXIMATE',
    displayLat: -6.8112,
    displayLng: 107.6188,
    thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/v123/lembang.webp',
    category: {
      id: 'cat-2',
      slug: 'nature',
      nameId: 'Alam',
      nameEn: 'Nature',
      colorHex: '#3B7A57',
      iconName: 'trees',
    },
    author: {
      id: 'u-2',
      username: 'budi',
      name: 'Budi Santoso',
    },
  },
];

function renderWithProviders(ui: ReactNode) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>{ui}</ToastProvider>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('StoryMap, PhotoPinMarker & Cloudinary Utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    markerClickHandlers.length = 0;

    server.use(
      http.get('http://localhost:5000/api/v1/stories/map-pins', ({ request }) => {
        const url = new URL(request.url);
        const search = url.searchParams.get('search');
        const filtered = search
          ? SAMPLE_PINS.filter((pin) => pin.title.toLowerCase().includes(search.toLowerCase()))
          : SAMPLE_PINS;

        return HttpResponse.json({
          success: true,
          data: { pins: filtered },
        });
      }),
    );
  });

  it('formats Cloudinary thumbnail URLs and clamps map bounds safely', () => {
    expect(
      toCloudinaryThumbnailUrl('https://res.cloudinary.com/demo/image/upload/v123/photo.webp'),
    ).toBe(
      'https://res.cloudinary.com/demo/image/upload/w_100,h_100,c_fill,q_auto,f_auto/v123/photo.webp',
    );
    expect(toCloudinaryThumbnailUrl('https://example.com/local.jpg')).toBe(
      'https://example.com/local.jpg',
    );
    expect(toCloudinaryThumbnailUrl(null)).toBeNull();

    expect(
      formatBoundsParam({
        south: -95.1234567,
        west: -190,
        north: 92,
        east: 185,
      }),
    ).toBe('-90,-180,90,180');
  });

  it('fetches map pins with query parameters and forwards AbortSignal', async () => {
    const pins = await getMapPinsApi({
      bounds: '-7.5,106.5,-6.1,107.9',
      search: 'Braga',
    });

    expect(pins).toHaveLength(1);
    expect(pins[0]?.id).toBe('pin-1');

    const controller = new AbortController();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { pins: SAMPLE_PINS } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const allPins = await getMapPinsApi({ category: 'culinary' }, controller.signal);
    expect(allPins).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:5000/api/v1/stories/map-pins?category=culinary',
      expect.objectContaining({ signal: controller.signal }),
    );
    fetchSpy.mockRestore();
  });

  it('renders MapPreviewCard with details, approximate badge, and closes on button click', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderWithProviders(<MapPreviewCard pin={SAMPLE_PINS[1]!} onClose={onClose} />);

    expect(screen.getByText('Lembah Tersembunyi')).toBeInTheDocument();
    expect(screen.getByText('Lembang, Bandung Barat')).toBeInTheDocument();
    expect(screen.getByText('@budi')).toBeInTheDocument();
    expect(screen.getByText('Alam')).toBeInTheDocument();
    expect(screen.getByText('Perkiraan Area')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /baca cerita/i })).toHaveAttribute(
      'href',
      '/story/pin-2',
    );

    await user.click(screen.getByRole('button', { name: /tutup pratinjau/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders StoryMapClient with cluster markers, approximate circles, scroll-zoom hint, and pin preview', async () => {
    renderWithProviders(<StoryMapClient initialPins={SAMPLE_PINS} lockScrollZoom={true} />);

    await waitFor(() => {
      expect(mockAddLayers).toHaveBeenCalled();
    });

    // Renders Circle only for APPROXIMATE pins
    const approxCircles = screen.getAllByTestId('mock-approx-circle');
    expect(approxCircles).toHaveLength(1);
    expect(approxCircles[0]).toHaveAttribute('data-center', '-6.8112,107.6188');
    expect(approxCircles[0]).toHaveAttribute('data-radius', '2000');

    // Wheel scroll while locked displays scroll-zoom hint without zooming
    const mapContainer = screen.getByTestId('story-map-container');
    fireEvent.wheel(mapContainer, { deltaY: 100 });
    expect(screen.getByTestId('scroll-zoom-hint')).toHaveTextContent(
      /tahan (ctrl|⌘) \+ scroll untuk memperbesar peta/i,
    );
    expect(mockZoomIn).not.toHaveBeenCalled();
    expect(mockZoomOut).not.toHaveBeenCalled();

    // Ctrl + wheel zooms in
    fireEvent.wheel(mapContainer, { deltaY: -100, ctrlKey: true });
    expect(mockZoomIn).toHaveBeenCalledTimes(1);

    // Clicking first pin opens MapPreviewCard
    expect(markerClickHandlers.length).toBeGreaterThan(0);
    markerClickHandlers[0]!();
    expect(await screen.findByTestId('map-preview-card')).toHaveTextContent('Kopi Pagi di Braga');
  });
});
