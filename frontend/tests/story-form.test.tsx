import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from './mocks/server';

const { pushMock, backMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  backMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    back: backMock,
  }),
  usePathname: () => '/add',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('browser-image-compression', () => ({
  default: vi.fn(async (file: File) => file),
}));

vi.mock('@/components/map/LocationPickerMap', () => ({
  default: function MockLocationPickerMap({
    onSelectPoint,
  }: {
    onSelectPoint: (lat: number, lng: number) => void;
  }) {
    return (
      <button type="button" onClick={() => onSelectPoint(-6.9175, 107.6191)}>
        Mock Pick Bandung
      </button>
    );
  },
}));

import { I18nProvider } from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { StoryForm } from '@/components/story/StoryForm';
import { ToastProvider } from '@/components/ui/Toast';
import * as storiesApi from '@/lib/api/stories.api';

function renderStoryForm(ui: ReactNode) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>{ui}</ToastProvider>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('StoryForm & Multi-Photo Compression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:mock-preview');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }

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
            ],
          },
        });
      }),
      http.get('https://nominatim.openstreetmap.org/reverse', () => {
        return HttpResponse.json({
          address: {
            village: 'Braga',
            city: 'Bandung',
            country: 'Indonesia',
          },
        });
      }),
    );
  });

  it('uploads photos, sets cover, removes photo, and rejects >5 photos', async () => {
    const user = userEvent.setup();
    renderStoryForm(<StoryForm mode="create" />);

    const galleryInput = screen.getByLabelText(/pilih dari galeri/i) as HTMLInputElement;
    const files2 = [
      new File(['a'], 'a.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'b.jpg', { type: 'image/jpeg' }),
    ];

    await user.upload(galleryInput, files2);
    expect(await screen.findAllByAltText(/story photo/i)).toHaveLength(2);
    expect(screen.getByText('Sampul')).toBeInTheDocument();

    // Set second photo as cover
    const setCoverBtn = screen.getByRole('button', { name: /jadikan sampul/i });
    await user.click(setCoverBtn);
    expect(screen.getAllByRole('button', { name: /jadikan sampul/i })).toHaveLength(1);

    // Reject adding 4 more (total 6 > 5)
    const files4 = [
      new File(['c'], 'c.jpg', { type: 'image/jpeg' }),
      new File(['d'], 'd.jpg', { type: 'image/jpeg' }),
      new File(['e'], 'e.jpg', { type: 'image/jpeg' }),
      new File(['f'], 'f.jpg', { type: 'image/jpeg' }),
    ];
    await user.upload(galleryInput, files4);
    expect(screen.getByRole('alert')).toHaveTextContent(
      /maksimal 5 foto yang diperbolehkan per cerita/i,
    );

    // Remove one photo
    const removeButtons = screen.getAllByRole('button', { name: /hapus foto/i });
    await user.click(removeButtons[0]!);
    expect(screen.getAllByAltText(/story photo/i)).toHaveLength(1);
  });

  it('opens WebRTC camera modal on Ambil Foto, stops tracks on close, and shows permission error when denied', async () => {
    const user = userEvent.setup();
    const stopMock = vi.fn();
    const mockStream = {
      getTracks: () => [{ stop: stopMock }],
    } as unknown as MediaStream;

    const getUserMediaMock = vi.fn().mockResolvedValue(mockStream);
    const enumerateDevicesMock = vi.fn().mockResolvedValue([{ kind: 'videoinput' }]);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: getUserMediaMock,
        enumerateDevices: enumerateDevicesMock,
      },
    });

    renderStoryForm(<StoryForm mode="create" />);

    const takePhotoBtn = screen.getByRole('button', { name: /ambil foto/i });
    await user.click(takePhotoBtn);

    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText(/ambil foto dengan kamera/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });

    // Closing modal stops active camera tracks
    const closeButtons = within(modal).getAllByRole('button', { name: /^tutup$/i });
    await user.click(closeButtons[1]!);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(stopMock).toHaveBeenCalled();
    });

    // Permission denied displays friendly error inside camera modal
    const deniedErr = new DOMException('Permission denied', 'NotAllowedError');
    getUserMediaMock.mockRejectedValueOnce(deniedErr);

    await user.click(takePhotoBtn);
    const errModal = await screen.findByRole('dialog');
    expect(await within(errModal).findByRole('alert')).toHaveTextContent(
      /izin akses kamera ditolak/i,
    );
  });

  it('enforces sequential step locking and preserves typed data when photos are removed', async () => {
    const user = userEvent.setup();
    renderStoryForm(<StoryForm mode="create" />);

    const backLink = screen.getByRole('link', { name: /kembali ke beranda/i });
    expect(backLink).toHaveAttribute('href', '/');

    const titleInput = screen.getByLabelText(/judul cerita/i);
    const categorySelect = screen.getByLabelText(/kategori/i);
    const narrativeInput = screen.getByLabelText(/narasi cerita/i);
    const locationInput = screen.getByLabelText(/nama lokasi/i);
    const gpsButton = screen.getByRole('button', { name: /gunakan lokasi saya/i });
    const submitButton = screen.getByRole('button', { name: /publikasikan cerita/i });

    // Initially Step 2, Step 3 & Step 4 (Publish) are locked/disabled
    expect(titleInput).toBeDisabled();
    expect(categorySelect).toBeDisabled();
    expect(narrativeInput).toBeDisabled();
    expect(locationInput).toBeDisabled();
    expect(gpsButton).toBeDisabled();
    expect(submitButton).toBeDisabled();
    expect(screen.getByText(/lengkapi foto cerita terlebih dahulu/i)).toBeInTheDocument();
    expect(screen.getByText(/lengkapi detail cerita terlebih dahulu/i)).toBeInTheDocument();
    expect(screen.getByText(/lengkapi lokasi & privasi terlebih dahulu/i)).toBeInTheDocument();

    // Upload 1 photo -> Step 2 unlocks, Step 3 remains locked
    const galleryInput = screen.getByLabelText(/pilih dari galeri/i) as HTMLInputElement;
    await user.upload(galleryInput, [new File(['a'], 'a.jpg', { type: 'image/jpeg' })]);

    expect(titleInput).toBeEnabled();
    expect(categorySelect).toBeEnabled();
    expect(narrativeInput).toBeEnabled();
    expect(locationInput).toBeDisabled();

    // Fill Step 2 -> Step 3 unlocks
    await user.type(titleInput, 'Senja di Punclut');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Perjalanan' })).toBeInTheDocument();
    });
    await user.selectOptions(categorySelect, 'cat-1');
    await user.type(narrativeInput, 'Udara sejuk dan lampu kota Bandung.');

    expect(locationInput).toBeEnabled();
    expect(gpsButton).toBeEnabled();

    // Clear category with X button -> category resets to empty & Step 3 re-locks
    const clearCategoryBtn = screen.getByRole('button', { name: /hapus pilihan kategori/i });
    await user.click(clearCategoryBtn);
    expect((categorySelect as HTMLSelectElement).value).toBe('');
    expect(locationInput).toBeDisabled();

    // Re-select category -> Step 3 unlocks again
    await user.selectOptions(categorySelect, 'cat-1');
    expect(locationInput).toBeEnabled();

    // Remove photo -> Step 2 & 3 re-lock without clearing typed text
    const removeButton = screen.getByRole('button', { name: /hapus foto/i });
    await user.click(removeButton);

    expect(titleInput).toBeDisabled();
    expect(locationInput).toBeDisabled();
    expect((titleInput as HTMLInputElement).value).toBe('Senja di Punclut');
    expect((narrativeInput as HTMLTextAreaElement).value).toBe(
      'Udara sejuk dan lampu kota Bandung.',
    );

    // Re-upload photo -> Step 2 & 3 unlock again with preserved values
    await user.upload(galleryInput, [new File(['b'], 'b.jpg', { type: 'image/jpeg' })]);
    expect(titleInput).toBeEnabled();
    expect(locationInput).toBeEnabled();
    expect((titleInput as HTMLInputElement).value).toBe('Senja di Punclut');
  });

  it('rejects narrative > 3000 chars and handles Nominatim auto-fill, ConfirmModal privacy summary, and discard modal', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(storiesApi, 'createStoryApi');

    server.use(
      http.post('http://localhost:5000/api/v1/stories', () => {
        return HttpResponse.json(
          {
            success: true,
            data: {
              story: {
                id: 'story-new-1',
                title: 'Pagi di Braga',
              },
            },
          },
          { status: 201 },
        );
      }),
    );

    renderStoryForm(<StoryForm mode="create" />);

    const galleryInput = screen.getByLabelText(/pilih dari galeri/i) as HTMLInputElement;
    await user.upload(galleryInput, [new File(['a'], 'a.jpg', { type: 'image/jpeg' })]);

    await user.type(screen.getByLabelText(/judul cerita/i), 'Pagi di Braga');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Perjalanan' })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/kategori/i), 'cat-1');

    // Fill narrative to unlock Step 3
    const narrativeInput = screen.getByLabelText(/narasi cerita/i);
    await user.type(narrativeInput, 'Kopi hangat di pagi hari.');

    // Pick location via mocked map -> shows floating coordinates pill & triggers Nominatim auto-fill
    await user.click(screen.getByRole('button', { name: 'Mock Pick Bandung' }));
    expect(screen.getByTestId('map-coordinates-pill')).toHaveTextContent('-6.91750, 107.61910');
    const locationInput = screen.getByLabelText(/nama lokasi/i) as HTMLInputElement;
    await waitFor(() => {
      expect(locationInput.value).toBe('Braga, Bandung, Indonesia');
    });

    // Step 4 unlocks once Steps 1–3 are complete
    expect(screen.getByText(/ceritamu siap dibagikan ke peta storymapapp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /publikasikan cerita/i })).toBeEnabled();

    // Reject > 3000 characters
    fireEvent.change(narrativeInput, { target: { value: 'x'.repeat(3001) } });
    await user.click(screen.getByRole('button', { name: /publikasikan cerita/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /narasi cerita maksimal 3\.000 karakter/i,
    );

    // Fix narrative and choose APPROXIMATE privacy
    fireEvent.change(narrativeInput, { target: { value: 'Kopi hangat di pagi hari.' } });
    await user.click(screen.getByLabelText(/tampilkan area saja/i));

    // Discard modal when clicking Cancel while dirty
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    const discardModal = screen.getByRole('dialog');
    expect(within(discardModal).getByText(/tinggalkan halaman ini/i)).toBeInTheDocument();
    await user.click(within(discardModal).getByRole('button', { name: /lanjut menulis/i }));

    // Submit opens ConfirmModal with privacy summary
    await user.click(screen.getByRole('button', { name: /publikasikan cerita/i }));
    const submitModal = screen.getByRole('dialog');
    expect(within(submitModal).getByText(/tampilkan area saja/i)).toBeInTheDocument();

    await user.click(within(submitModal).getByRole('button', { name: /ya, publikasikan/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
      const sentFormData = createSpy.mock.calls[0]?.[0];
      expect(sentFormData?.get('title')).toBe('Pagi di Braga');
      expect(sentFormData?.get('locationPrivacy')).toBe('APPROXIMATE');
      expect(pushMock).toHaveBeenCalledWith('/');
    });
  });

  it('plays exit transition on Kembali ke Beranda, prevents double-click, and handles clean Batal', async () => {
    const user = userEvent.setup();
    renderStoryForm(<StoryForm mode="create" />);

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });

    const wrapper = screen.getByTestId('story-form-page-wrapper');
    const backLink = screen.getByRole('link', { name: /kembali ke beranda/i });

    await user.click(backLink);
    await user.click(backLink);

    expect(wrapper).toHaveClass('animate-journal-page-exit');
    expect(pushMock).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/');
    });

    // Clean Batal also triggers exit transition and navigates home
    pushMock.mockClear();
    const { unmount } = renderStoryForm(<StoryForm mode="create" />);
    const cancelButtons = screen.getAllByRole('button', { name: 'Batal' });
    await user.click(cancelButtons[cancelButtons.length - 1]!);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/');
    });
    unmount();
  });

  it('navigates immediately without delay when prefers-reduced-motion is enabled', async () => {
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
      renderStoryForm(<StoryForm mode="create" />);
      await user.click(screen.getByRole('link', { name: /kembali ke beranda/i }));
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/');
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
