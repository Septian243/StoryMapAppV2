'use client';

import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Flag,
  Image as ImageIcon,
  ImagePlus,
  Lock,
  PenLine,
  Plus,
  Star,
  UploadCloud,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { LocationPicker } from '@/components/map/LocationPicker';
import { useI18n } from '@/components/providers/I18nProvider';
import { CameraCaptureModal } from '@/components/story/CameraCaptureModal';
import { MobileStepBadge, StoryStepTimeline } from '@/components/story/StoryStepTimeline';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api';
import { getCategoriesApi } from '@/lib/api/categories.api';
import { createStoryApi, updateStoryApi } from '@/lib/api/stories.api';
import { MAX_STORY_PHOTOS, compressStoryPhoto } from '@/lib/image-compress';
import type { Category, LocationPrivacy, StoryItem } from '@/types/story';

interface PhotoEntry {
  localId: string;
  existingPhotoId?: string;
  file?: File;
  previewUrl: string;
  isObjectUrl: boolean;
}

export interface StoryFormProps {
  mode: 'create' | 'edit';
  initialStory?: StoryItem;
}

const EXIT_DURATION_MS = 200;

function generateTempId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `temp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function StoryForm({ mode, initialStory }: StoryFormProps) {
  const { locale, messages } = useI18n();
  const { showToast } = useToast();
  const router = useRouter();

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const clientTempIdRef = useRef<string>(generateTempId());
  const exitTimerRef = useRef<number | null>(null);
  const isExitingRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [photos, setPhotos] = useState<PhotoEntry[]>(() => {
    if (!initialStory) return [];
    return initialStory.photos.map((photo) => ({
      localId: photo.id,
      existingPhotoId: photo.id,
      previewUrl: photo.imageUrl,
      isObjectUrl: false,
    }));
  });
  const [coverLocalId, setCoverLocalId] = useState<string | null>(
    initialStory?.photos[0]?.id ?? null,
  );
  const [title, setTitle] = useState(initialStory?.title ?? '');
  const [categoryId, setCategoryId] = useState(initialStory?.category.id ?? '');
  const [content, setContent] = useState(initialStory?.content ?? '');
  const [locationName, setLocationName] = useState(initialStory?.locationName ?? '');
  const [lat, setLat] = useState<number | null>(initialStory?.displayLat ?? null);
  const [lng, setLng] = useState<number | null>(initialStory?.displayLng ?? null);
  const [privacy, setPrivacy] = useState<LocationPrivacy>(
    initialStory?.locationPrivacy ?? 'EXACT',
  );

  const [isDirty, setIsDirty] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState(false);
  const [isConfirmDiscardOpen, setIsConfirmDiscardOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // Ignore in environments without scrollTo
    }

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  const navigateHomeWithExit = useCallback(() => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      router.push('/');
      return;
    }

    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      router.push('/');
    }, EXIT_DURATION_MS);
  }, [router]);

  const handleBackToHomeClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    navigateHomeWithExit();
  };

  useEffect(() => {
    let active = true;
    getCategoriesApi()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {
        // Categories fallback handled when empty
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      photos.forEach((p) => {
        if (p.isObjectUrl) {
          URL.revokeObjectURL(p.previewUrl);
        }
      });
    };
    // Cleanup object URLs only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processPhotoFiles = async (selected: File[]) => {
    if (selected.length === 0) return;

    setErrorMessage(null);
    if (photos.length + selected.length > MAX_STORY_PHOTOS) {
      setErrorMessage(messages.storyForm.validation.maxPhotos);
      return;
    }

    setIsCompressing(true);
    try {
      const compressedFiles = await Promise.all(selected.map((file) => compressStoryPhoto(file)));
      const newEntries: PhotoEntry[] = compressedFiles.map((file) => ({
        localId: generateTempId(),
        file,
        previewUrl: URL.createObjectURL(file),
        isObjectUrl: true,
      }));

      setPhotos((prev) => {
        const next = [...prev, ...newEntries];
        if (!coverLocalId && next[0]) {
          setCoverLocalId(next[0].localId);
        }
        return next;
      });
      setIsDirty(true);
    } catch {
      setErrorMessage('Failed to process selected photos.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handlePhotoFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    await processPhotoFiles(selected);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (photos.length < MAX_STORY_PHOTOS && !isCompressing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (photos.length >= MAX_STORY_PHOTOS || isCompressing) return;
    const imageFiles = Array.from(event.dataTransfer.files).filter((file) =>
      file.type.startsWith('image/'),
    );
    void processPhotoFiles(imageFiles);
  };

  const handleRemovePhoto = (localId: string) => {
    setErrorMessage(null);
    setPhotos((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target?.isObjectUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((p) => p.localId !== localId);
      if (coverLocalId === localId) {
        setCoverLocalId(next[0]?.localId ?? null);
      }
      return next;
    });
    setIsDirty(true);
  };

  const validateForm = (): string | null => {
    if (photos.length < 1) return messages.storyForm.validation.minPhotos;
    if (photos.length > MAX_STORY_PHOTOS) return messages.storyForm.validation.maxPhotos;
    if (!title.trim()) return messages.storyForm.validation.titleRequired;
    if (title.trim().length > 120) return messages.storyForm.validation.titleMax;
    if (!categoryId) return messages.storyForm.validation.categoryRequired;
    if (!content.trim()) return messages.storyForm.validation.contentRequired;
    if (content.trim().length > 3000) return messages.storyForm.validation.contentMax;
    if (lat === null || lng === null) return messages.storyForm.validation.coordinatesRequired;
    if (!locationName.trim()) return messages.storyForm.validation.locationRequired;
    return null;
  };

  const handlePreSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    setErrorMessage(null);
    setIsConfirmSubmitOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('content', content.trim());
      formData.append('categoryId', categoryId);
      formData.append('locationName', locationName.trim());
      formData.append('locationPrivacy', privacy);
      formData.append('exactLat', String(lat));
      formData.append('exactLng', String(lng));

      if (mode === 'create') {
        formData.append('clientTempId', clientTempIdRef.current);
        const coverIndex = Math.max(
          0,
          photos.findIndex((p) => p.localId === coverLocalId),
        );
        formData.append('coverIndex', String(coverIndex));
        photos.forEach((p) => {
          if (p.file) {
            formData.append('photos', p.file);
          }
        });

        await createStoryApi(formData);
        showToast(messages.storyForm.createSuccess, 'success');
      } else if (initialStory) {
        const keepPhotoIds = photos
          .map((p) => p.existingPhotoId)
          .filter((id): id is string => Boolean(id));
        formData.append('keepPhotoIds', JSON.stringify(keepPhotoIds));

        const coverEntry = photos.find((p) => p.localId === coverLocalId);
        if (coverEntry?.existingPhotoId) {
          formData.append('coverPhotoId', coverEntry.existingPhotoId);
        }

        photos.forEach((p) => {
          if (p.file) {
            formData.append('photos', p.file);
          }
        });

        await updateStoryApi(initialStory.id, formData);
        showToast(messages.storyForm.updateSuccess, 'success');
      }

      setIsConfirmSubmitOpen(false);
      navigateHomeWithExit();
    } catch (err) {
      setIsConfirmSubmitOpen(false);
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to save story.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelClick = () => {
    if (isExitingRef.current) return;
    if (isDirty) {
      setIsConfirmDiscardOpen(true);
      return;
    }
    navigateHomeWithExit();
  };

  const privacyLabel =
    privacy === 'EXACT'
      ? messages.storyForm.privacyExactTitle
      : messages.storyForm.privacyApproximateTitle;

  const isStep1Complete = photos.length >= 1;
  const isStep2Locked = !isStep1Complete;
  const step1Progress = isStep1Complete ? 1 : 0;

  const rawStep2Count =
    (title.trim().length > 0 ? 1 : 0) +
    (categoryId.trim().length > 0 ? 1 : 0) +
    (content.trim().length > 0 ? 1 : 0);
  const isStep2Complete = !isStep2Locked && rawStep2Count === 3;
  const step2Progress = isStep2Locked ? 0 : rawStep2Count / 3;

  const isStep3Locked = !isStep1Complete || !isStep2Complete;
  const rawStep3Progress =
    (lat !== null && lng !== null ? 0.5 : 0) + (locationName.trim().length > 0 ? 0.5 : 0);
  const isStep3Complete = !isStep3Locked && rawStep3Progress >= 1;
  const step3Progress = isStep3Locked ? 0 : rawStep3Progress;

  const isFormReady = isStep1Complete && isStep2Complete && isStep3Complete;
  const stepCompletionFlags = [isStep1Complete, isStep2Complete, isStep3Complete, isFormReady];
  const completedStepsCount = stepCompletionFlags.filter(Boolean).length;

  const mastheadSteps = [
    {
      id: 'story-step-1',
      label: messages.storyForm.stepperPhoto,
      done: isStep1Complete,
      locked: false,
    },
    {
      id: 'story-step-2',
      label: messages.storyForm.stepperDetails,
      done: isStep2Complete,
      locked: isStep2Locked,
    },
    {
      id: 'story-step-3',
      label: messages.storyForm.stepperLocation,
      done: isStep3Complete,
      locked: isStep3Locked,
    },
    {
      id: 'story-step-4',
      label: messages.storyForm.stepperPublish,
      done: isFormReady,
      locked: !isFormReady,
    },
  ];

  const formattedToday = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const activeCoverIndex = Math.max(
    0,
    photos.findIndex((p) => p.localId === coverLocalId),
  );
  const coverPhoto = photos[activeCoverIndex] ?? photos[0] ?? null;

  return (
    <div
      data-testid="story-form-page-wrapper"
      className={`relative w-full max-w-full overflow-x-clip ${
        isExiting ? 'animate-journal-page-exit pointer-events-none motion-reduce:animate-none' : ''
      }`}
    >
      {/* Subtle Non-Interactive Travel Journal Background Ornaments */}
      <div
        aria-hidden="true"
        className="animate-journal-ornaments pointer-events-none absolute inset-0 z-0 select-none overflow-hidden motion-reduce:animate-none"
        style={{ color: 'var(--journal-ornament-color)' }}
      >
        {/* Top-Left: Topographic Contour Lines + Map Coordinate Crosshairs */}
        <svg
          viewBox="0 0 340 240"
          className="absolute -left-16 -top-8 h-[200px] w-[280px] sm:h-[240px] sm:w-[340px]"
          fill="none"
        >
          <path
            d="M0 44 C78 24, 146 84, 228 56 C276 40, 310 64, 336 48"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M0 92 C88 72, 158 128, 242 102 C288 88, 316 112, 340 96"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M112 138 V154 M104 146 H120 M216 178 V192 M209 185 H223"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>

        {/* Middle-Left (Bab 02-03): Travel Signpost / Map Pin & Short Dashed Trail */}
        <svg
          viewBox="0 0 220 220"
          className="absolute -left-12 top-[40%] h-[180px] w-[180px] sm:h-[220px] sm:w-[220px]"
          fill="none"
        >
          <path
            d="M108 32 C84 32, 66 50, 66 74 C66 106, 108 144, 108 144 C108 144, 150 106, 150 74 C150 50, 132 32, 108 32 Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="108" cy="74" r="14" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M28 184 C62 172, 86 164, 108 156 C136 146, 162 162, 196 150"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
        </svg>

        {/* Bottom-Left (near Bab 04 Publikasi): Paper Plane Aiming Toward Publish */}
        <svg
          viewBox="0 0 260 160"
          className="absolute -left-6 bottom-[11%] h-[120px] w-[200px] sm:h-[150px] sm:w-[240px]"
          fill="none"
        >
          <path
            d="M18 124 C74 134, 118 106, 164 68"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
          <path
            d="M168 62 L212 46 L186 84 L180 70 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
        {/* Top-Right: Cropped Compass Rose + Dashed Flight Trail & Paper Plane */}
        <svg
          viewBox="0 0 360 280"
          className="absolute -right-12 -top-8 h-[240px] w-[320px] sm:h-[280px] sm:w-[360px]"
          fill="none"
        >
          <circle cx="265" cy="85" r="88" stroke="currentColor" strokeWidth="1.5" />
          <circle
            cx="265"
            cy="85"
            r="68"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <path
            d="M265 8 L277 73 L342 85 L277 97 L265 162 L253 97 L188 85 L253 73 Z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="265" cy="85" r="7" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M24 218 C88 228, 134 196, 174 152"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="5 6"
            strokeLinecap="round"
          />
          <path
            d="M174 142 L202 128 L188 156 L184 146 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>

        {/* Right-Middle: Travel Passport Stamp / Postmark */}
        <svg
          viewBox="0 0 260 260"
          className="absolute -right-16 top-[36%] h-[240px] w-[240px] sm:h-[270px] sm:w-[270px]"
          fill="none"
        >
          <circle cx="130" cy="130" r="96" stroke="currentColor" strokeWidth="1.6" />
          <circle
            cx="130"
            cy="130"
            r="82"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="5 5"
          />
          <circle cx="130" cy="130" r="56" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M38 118 Q62 110, 84 118 T130 118 T176 118 T222 118"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M38 142 Q62 134, 84 142 T130 142 T176 142 T222 142"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M130 86 L134 126 L174 130 L134 134 L130 174 L126 134 L86 130 L126 126 Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>

        {/* Bottom-Left: Mountain Ridge Silhouette & Topographic Contour Lines */}
        <svg
          viewBox="0 0 460 260"
          className="absolute -bottom-8 -left-16 h-[220px] w-[360px] sm:h-[260px] sm:w-[460px]"
          fill="none"
        >
          <path
            d="M0 190 L82 112 L144 162 L218 88 L294 168 L352 126 L440 196"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M0 218 C95 198, 175 232, 275 212 C355 196, 410 226, 460 216"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <path
            d="M0 242 C105 224, 185 252, 290 236 C365 224, 415 248, 460 240"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>

        {/* Bottom-Right: Tilted Postage Stamp / Postcard Line-Art Sketch */}
        <svg
          viewBox="0 0 220 180"
          className="absolute -right-6 bottom-[16%] h-[160px] w-[200px] -rotate-[7deg] sm:h-[180px] sm:w-[220px]"
          fill="none"
        >
          <rect
            x="18"
            y="18"
            width="150"
            height="112"
            rx="6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <rect x="28" y="28" width="130" height="92" rx="3" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="62" cy="56" r="10" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M34 106 L70 72 L96 96 L122 66 L152 106"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M126 128 Q144 120, 162 128 T198 128"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M126 142 Q144 134, 162 142 T198 142"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      </div>

      <main className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
      <form onSubmit={handlePreSubmit} className="space-y-6" noValidate>
        {/* Editorial Masthead Header with Back to Home Link & Labeled Mini Stepper */}
        <div
          style={{ animationDelay: '0ms' }}
          className="animate-journal-block flex min-w-0 flex-col gap-4 border-b border-border-subtle/80 pb-5 motion-reduce:animate-none md:ml-[64px] lg:ml-[96px] lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="min-w-0">
            <Link
              href="/"
              data-no-transition="true"
              onClick={handleBackToHomeClick}
              className="group mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <ArrowLeft
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>{messages.storyForm.backToHome}</span>
            </Link>
            <h1 className="font-serif text-3xl font-semibold text-text-primary">
              {mode === 'create' ? messages.storyForm.createTitle : messages.storyForm.editTitle}
            </h1>
            <p className="mt-1.5 text-sm text-text-secondary">
              {mode === 'create'
                ? messages.storyForm.createSubtitle
                : messages.storyForm.editSubtitle}
            </p>
          </div>

          <div
            data-testid="journal-progress-pill"
            className="inline-flex max-w-full flex-wrap items-center gap-3 self-start rounded-2xl border border-border-subtle/80 bg-[var(--journal-field-bg)] px-4 py-2.5 shadow-sm backdrop-blur-sm lg:self-end"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>{formattedToday}</span>
            </div>

            <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

            {/* Desktop & Tablet (sm+): Labeled Horizontal Mini Stepper */}
            <div className="hidden items-center gap-1.5 sm:flex">
              {mastheadSteps.map((item, idx) => (
                <div key={item.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={item.locked}
                    onClick={() => {
                      document.getElementById(item.id)?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-1 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      item.locked
                        ? 'cursor-not-allowed text-text-muted'
                        : 'cursor-pointer hover:text-accent'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        item.done
                          ? 'border-accent bg-accent text-white'
                          : item.locked
                            ? 'border-border-subtle bg-transparent'
                            : 'border-accent bg-transparent'
                      }`}
                      aria-hidden="true"
                    >
                      {item.done ? (
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      ) : !item.locked ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                      ) : null}
                    </span>
                    <span
                      className={
                        item.done
                          ? 'font-semibold text-text-primary'
                          : item.locked
                            ? 'font-medium text-text-muted'
                            : 'font-semibold text-accent'
                      }
                    >
                      {item.label}
                    </span>
                  </button>

                  {idx < mastheadSteps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`h-px w-3 transition-colors ${
                        item.done ? 'bg-accent/55' : 'bg-border-subtle'
                      }`}
                    />
                  )}
                </div>
              ))}

              <span
                className={`ml-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  isFormReady
                    ? 'border-accent/40 bg-accent-soft text-accent'
                    : 'border-border-subtle bg-subtle/80 text-text-secondary'
                }`}
              >
                {isFormReady ? messages.storyForm.stepperReadyShort : `${completedStepsCount}/4`}
              </span>
            </div>

            {/* Mobile (< sm): Compact 4-Dot Summary */}
            <div className="flex items-center gap-2 sm:hidden">
              <span className="text-xs font-semibold text-text-primary">
                {isFormReady
                  ? messages.storyForm.progressReady
                  : `${completedStepsCount} / 4 ${messages.storyForm.progressDoneSuffix}`}
              </span>
              <div className="flex items-center gap-1" aria-hidden="true">
                {stepCompletionFlags.map((done, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 w-3.5 rounded-full transition-colors duration-300 ${
                      done ? 'bg-accent' : 'bg-border-subtle'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger md:ml-[64px] lg:ml-[96px]"
          >
            {errorMessage}
          </div>
        )}

        {/* 4 Open Journal Chapters with Continuous Footprint Timeline & Sequential Locking */}
        <div>
          <StoryStepTimeline
            steps={[
              {
                stepNumber: 1,
                progress: step1Progress,
                isLocked: false,
                content: (
                  <section className="py-4 sm:py-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-accent/80">
                          {messages.storyForm.chapter1Eyebrow}
                        </p>
                        <h2 className="flex flex-wrap items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
                          <MobileStepBadge stepNumber={1} progress={step1Progress} />
                          <UploadCloud className="h-5 w-5 text-accent" aria-hidden="true" />
                          <span>{messages.storyForm.photosLabel}</span>
                          <span className="rounded-full border border-border-subtle bg-subtle/80 px-2.5 py-0.5 font-mono text-xs font-medium text-text-secondary">
                            {photos.length} / {MAX_STORY_PHOTOS}
                          </span>
                          {isCompressing && (
                            <span className="font-sans text-xs font-normal text-accent">
                              {messages.storyForm.compressing}
                            </span>
                          )}
                        </h2>
                        <p className="mt-1 text-xs text-text-secondary">
                          {messages.storyForm.photosHint}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={photos.length >= MAX_STORY_PHOTOS || isCompressing}
                          onClick={() => galleryInputRef.current?.click()}
                        >
                          <ImagePlus className="h-4 w-4" aria-hidden="true" />
                          <span>{messages.storyForm.chooseGallery}</span>
                        </Button>

                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={photos.length >= MAX_STORY_PHOTOS || isCompressing}
                          onClick={() => setIsCameraModalOpen(true)}
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>{messages.storyForm.takePhoto}</span>
                        </Button>
                      </div>
                    </div>

                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handlePhotoFiles(e)}
                      className="hidden"
                      aria-label={messages.storyForm.chooseGallery}
                    />

                    <div
                      className="mt-3.5 ml-1 border-l-2 pl-4 transition-colors duration-300 sm:pl-5"
                      style={{
                        borderColor: isStep1Complete
                          ? 'var(--chapter-guide-border-done)'
                          : 'var(--chapter-guide-border)',
                      }}
                    >
                      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                        {/* Left Column (lg:col-span-7): Pure Cover Preview (0/5) or Hero Cover (1-5/5) */}
                        <div className="min-w-0 lg:col-span-7 lg:h-[450px]">
                          {photos.length === 0 ? (
                            <div className="relative flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border border-border-subtle/80 bg-[var(--journal-dropzone-bg)] px-6 py-8 text-center backdrop-blur-[2px]">
                              {/* Viewfinder 4 Corner Brackets */}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute left-3 top-3 h-4 w-4 rounded-tl border-l-2 border-t-2 border-accent/45"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-3 top-3 h-4 w-4 rounded-tr border-r-2 border-t-2 border-accent/45"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 rounded-bl border-b-2 border-l-2 border-accent/45"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 rounded-br border-b-2 border-r-2 border-accent/45"
                              />

                              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-subtle/80 text-text-muted">
                                <ImageIcon className="h-6 w-6" aria-hidden="true" />
                              </div>
                              <p className="text-sm font-medium text-text-primary">
                                {messages.storyForm.coverPreviewTitle}
                              </p>
                              <p className="mt-1 text-xs text-text-secondary">
                                {messages.storyForm.coverPreviewSubtitle}
                              </p>
                            </div>
                          ) : (
                            coverPhoto && (
                              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm lg:aspect-auto lg:h-full">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={coverPhoto.previewUrl}
                                  alt={messages.storyForm.heroCoverBadge}
                                  className="h-full w-full object-cover object-center"
                                />

                                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-pill bg-accent px-2.5 py-1 text-xs font-medium text-white shadow-sm">
                                  <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                                  <span>{messages.storyForm.heroCoverBadge}</span>
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleRemovePhoto(coverPhoto.localId)}
                                  aria-label={messages.storyForm.removeCoverPhoto}
                                  className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-status-danger"
                                >
                                  <X className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-4 pb-3 pt-8 text-white">
                                  <p className="font-mono text-xs font-medium">
                                    {messages.storyForm.photoIndexLabel
                                      .replace('{index}', String(activeCoverIndex + 1))
                                      .replace('{total}', String(photos.length))}
                                  </p>
                                  {coverPhoto.file?.name && (
                                    <p className="mt-0.5 truncate text-xs text-white/80">
                                      {coverPhoto.file.name}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )
                          )}
                        </div>

                        {/* Right Column (lg:col-span-5): Upload Dropzone (0/5) or Scrollable Gallery (1-5/5) */}
                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={`flex min-w-0 flex-col justify-between rounded-2xl border bg-[var(--journal-dropzone-bg)] p-4 backdrop-blur-[2px] transition-colors duration-200 lg:col-span-5 lg:h-[450px] ${
                            isDragging
                              ? 'border-accent ring-2 ring-accent/30'
                              : 'border-border-subtle/80'
                          }`}
                        >
                          <div className="shrink-0">
                            <p className="text-sm font-semibold text-text-primary">
                              {messages.storyForm.photoListTitle} ({photos.length} /{' '}
                              {MAX_STORY_PHOTOS})
                            </p>
                            <p className="mt-0.5 text-xs text-text-secondary">
                              {photos.length === 0
                                ? messages.storyForm.photoListEmptyHint
                                : messages.storyForm.photoListHint}
                            </p>
                          </div>

                          <div className="my-3 min-h-0 flex-1">
                            {photos.length === 0 ? (
                              <button
                                type="button"
                                disabled={isCompressing}
                                onClick={() => galleryInputRef.current?.click()}
                                className={`flex h-full min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
                                  isDragging
                                    ? 'border-accent bg-accent-soft/35'
                                    : 'border-border-subtle bg-subtle/40 hover:border-accent/60 hover:bg-accent-soft/20'
                                }`}
                              >
                                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                                  <UploadCloud className="h-5 w-5" aria-hidden="true" />
                                </div>
                                <p className="text-sm font-medium text-text-primary">
                                  {messages.storyForm.dropzoneTitle}
                                </p>
                                <p className="mt-1 text-xs text-text-secondary">
                                  {messages.storyForm.dropzoneSubtitle}
                                </p>
                              </button>
                            ) : (
                              <div className="journal-scrollbar h-full max-h-[320px] overflow-y-auto pr-1 lg:max-h-none">
                                <div className="grid grid-cols-2 gap-3">
                                  {photos.map((photo, index) => {
                                    const isCover = photo.localId === coverLocalId;
                                    return (
                                      <div
                                        key={photo.localId}
                                        className={`group relative aspect-[4/3] overflow-hidden rounded-xl border bg-surface p-1 shadow-sm transition-shadow ${
                                          isCover
                                            ? 'border-accent ring-2 ring-accent/30'
                                            : 'border-border-subtle/80'
                                        }`}
                                      >
                                        <div className="relative h-full w-full overflow-hidden rounded-lg">
                                          {/* eslint-disable-next-line @next/next/no-img-element */}
                                          <img
                                            src={photo.previewUrl}
                                            alt={`Story photo ${index + 1}`}
                                            className="h-full w-full object-cover object-center"
                                          />

                                          {isCover && (
                                            <span className="absolute left-1.5 top-1.5 rounded-pill bg-accent px-2 py-0.5 text-[10px] font-medium text-white shadow-sm">
                                              {messages.storyForm.coverBadge}
                                            </span>
                                          )}

                                          <button
                                            type="button"
                                            onClick={() => handleRemovePhoto(photo.localId)}
                                            aria-label={messages.storyForm.removePhoto}
                                            className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-status-danger"
                                          >
                                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                                          </button>

                                          {!isCover && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setCoverLocalId(photo.localId);
                                                setIsDirty(true);
                                              }}
                                              className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-pill bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-accent"
                                            >
                                              <Star className="h-2.5 w-2.5" aria-hidden="true" />
                                              <span>{messages.storyForm.setAsCover}</span>
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}

                                  {photos.length < MAX_STORY_PHOTOS && (
                                    <button
                                      type="button"
                                      disabled={isCompressing}
                                      onClick={() => galleryInputRef.current?.click()}
                                      className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-subtle bg-surface/50 text-text-secondary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      <Plus className="h-5 w-5" aria-hidden="true" />
                                      <span className="text-xs font-medium">
                                        {messages.storyForm.addMorePhoto}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          <p className="shrink-0 border-t border-dashed border-border-subtle/80 pt-2.5 text-xs leading-relaxed text-text-secondary">
                            {messages.storyForm.photoTips}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                ),
              },
              {
                stepNumber: 2,
                progress: step2Progress,
                isLocked: isStep2Locked,
                content: (
                  <section
                    className={`py-4 transition-opacity duration-300 sm:py-6 ${
                      isStep2Locked ? 'opacity-55' : 'opacity-100'
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-accent/80">
                          {messages.storyForm.chapter2Eyebrow}
                        </p>
                        <h2 className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
                          <MobileStepBadge
                            stepNumber={2}
                            progress={step2Progress}
                            isLocked={isStep2Locked}
                          />
                          <PenLine className="h-5 w-5 text-accent" aria-hidden="true" />
                          <span>{messages.storyForm.detailsSection}</span>
                        </h2>
                        <p className="mt-1 text-xs text-text-secondary">
                          {messages.storyForm.detailsHint}
                        </p>
                      </div>

                      {isStep2Locked && (
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border-subtle bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{messages.storyForm.lockedDetailsHint}</span>
                        </span>
                      )}
                    </div>

                    <div
                      className={`mt-3.5 ml-1 space-y-3.5 border-l-2 pl-4 transition-colors duration-300 sm:pl-5 ${
                        isStep2Locked ? 'pointer-events-none select-none' : ''
                      }`}
                      style={{
                        borderColor: isStep2Complete
                          ? 'var(--chapter-guide-border-done)'
                          : 'var(--chapter-guide-border)',
                      }}
                    >
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                        {/* Judul Cerita */}
                        <div className="min-w-0 md:col-span-8">
                          <div className="mb-1.5 flex items-center justify-between">
                            <label
                              htmlFor="story-title"
                              className="text-sm font-medium text-text-primary"
                            >
                              {messages.storyForm.titleLabel}
                            </label>
                            <span className="font-mono text-xs text-text-muted">
                              {title.length} / 120
                            </span>
                          </div>
                          <Input
                            id="story-title"
                            placeholder={messages.storyForm.titlePlaceholder}
                            value={title}
                            onChange={(e) => {
                              setTitle(e.target.value);
                              setIsDirty(true);
                            }}
                            maxLength={140}
                            appearance="journal"
                            disabled={isStep2Locked}
                            required
                          />
                        </div>

                        {/* Kategori */}
                        <div className="flex min-w-0 flex-col gap-1.5 md:col-span-4">
                          <label
                            htmlFor="story-category"
                            className="text-sm font-medium text-text-primary"
                          >
                            {messages.storyForm.categoryLabel}
                          </label>
                          <div className="relative">
                            <select
                              id="story-category"
                              value={categoryId}
                              onChange={(e) => {
                                setCategoryId(e.target.value);
                                setIsDirty(true);
                              }}
                              disabled={isStep2Locked}
                              className={`min-h-[44px] w-full appearance-none rounded-xl border border-border-subtle/80 bg-[var(--journal-field-bg)] py-2 pl-3.5 text-base text-text-primary backdrop-blur-sm transition-colors focus-visible:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-not-allowed ${
                                categoryId && !isStep2Locked ? 'pr-16' : 'pr-10'
                              }`}
                              required
                            >
                              <option value="">{messages.storyForm.categoryPlaceholder}</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {locale === 'id' ? cat.nameId : cat.nameEn}
                                </option>
                              ))}
                            </select>
                            {categoryId && !isStep2Locked && (
                              <button
                                type="button"
                                aria-label={messages.storyForm.clearCategory}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCategoryId('');
                                  setIsDirty(true);
                                }}
                                className="absolute right-9 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <ChevronDown
                              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Narasi Cerita */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="story-content"
                            className="text-sm font-medium text-text-primary"
                          >
                            {messages.storyForm.contentLabel}
                          </label>
                          <span
                            className={`font-mono text-xs ${content.length > 3000 ? 'font-medium text-status-danger' : 'text-text-muted'}`}
                          >
                            {content.length} / 3.000
                          </span>
                        </div>
                        <textarea
                          id="story-content"
                          rows={7}
                          placeholder={messages.storyForm.contentPlaceholder}
                          value={content}
                          onChange={(e) => {
                            setContent(e.target.value);
                            setIsDirty(true);
                          }}
                          disabled={isStep2Locked}
                          className="min-h-[200px] w-full resize-y rounded-xl border border-border-subtle/80 bg-[var(--journal-field-bg)] px-3.5 py-2.5 text-base leading-relaxed text-text-primary backdrop-blur-sm transition-colors placeholder:text-text-muted focus-visible:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-not-allowed"
                          required
                        />
                      </div>
                    </div>
                  </section>
                ),
              },
              {
                stepNumber: 3,
                progress: step3Progress,
                isLocked: isStep3Locked,
                content: (
                  <LocationPicker
                    lat={lat}
                    lng={lng}
                    locationName={locationName}
                    privacy={privacy}
                    eyebrow={messages.storyForm.chapter3Eyebrow}
                    disabled={isStep3Locked}
                    isComplete={isStep3Complete}
                    lockedMessage={messages.storyForm.lockedLocationHint}
                    mobileStepBadge={
                      <MobileStepBadge
                        stepNumber={3}
                        progress={step3Progress}
                        isLocked={isStep3Locked}
                      />
                    }
                    onChangeCoordinates={(nextLat, nextLng) => {
                      setLat(nextLat);
                      setLng(nextLng);
                      setIsDirty(true);
                    }}
                    onChangeLocationName={(nextName) => {
                      setLocationName(nextName);
                      setIsDirty(true);
                    }}
                    onChangePrivacy={(nextPrivacy) => {
                      setPrivacy(nextPrivacy);
                      setIsDirty(true);
                    }}
                  />
                ),
              },
              {
                stepNumber: 4,
                progress: isFormReady ? 1 : 0,
                isLocked: !isFormReady,
                completeIcon: 'send',
                content: (
                  <section
                    className={`py-4 transition-opacity duration-300 sm:py-6 ${
                      !isFormReady ? 'opacity-60' : 'opacity-100'
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-accent/80">
                          {messages.storyForm.chapter4Eyebrow}
                        </p>
                        <h2 className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
                          <MobileStepBadge
                            stepNumber={4}
                            progress={isFormReady ? 1 : 0}
                            isLocked={!isFormReady}
                            completeIcon="send"
                          />
                          <Flag className="h-5 w-5 text-accent" aria-hidden="true" />
                          <span>{messages.storyForm.publishSection}</span>
                        </h2>
                      </div>

                      {!isFormReady && (
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border-subtle bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{messages.storyForm.lockedPublishHint}</span>
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-3.5 ml-1 space-y-3 border-l-2 pl-4 transition-colors duration-300 sm:pl-5"
                      style={{
                        borderColor: isFormReady
                          ? 'var(--chapter-guide-border-done)'
                          : 'var(--chapter-guide-border)',
                      }}
                    >
                      <p className="text-xs text-text-secondary">
                        {!isFormReady
                          ? messages.storyForm.publishLockedHint
                          : messages.storyForm.publishReadyHint}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="submit"
                          disabled={isSubmitting || !isFormReady}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors duration-200 ease-out hover:bg-[var(--cta-write-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSubmitting && (
                            <span
                              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {mode === 'create'
                              ? messages.storyForm.publish
                              : messages.storyForm.saveChanges}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isExiting}
                          onClick={handleCancelClick}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border-subtle bg-[var(--journal-field-bg)] px-5 py-2.5 text-sm font-medium text-text-primary transition-colors duration-200 ease-out hover:bg-[var(--nav-ghost-hover-bg)] hover:text-[var(--nav-ghost-hover-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {messages.storyForm.cancel}
                        </button>
                      </div>
                    </div>
                  </section>
                ),
              },
            ]}
          />
        </div>
      </form>

      {/* Confirm Submit Modal (includes Location Privacy summary) */}
      <ConfirmModal
        isOpen={isConfirmSubmitOpen}
        title={
          mode === 'create'
            ? messages.storyForm.confirmSubmitModal.createTitle
            : messages.storyForm.confirmSubmitModal.editTitle
        }
        confirmLabel={
          mode === 'create'
            ? messages.storyForm.confirmSubmitModal.confirmCreate
            : messages.storyForm.confirmSubmitModal.confirmEdit
        }
        cancelLabel={messages.storyForm.confirmSubmitModal.cancel}
        isLoading={isSubmitting}
        onConfirm={() => void handleConfirmSubmit()}
        onCancel={() => setIsConfirmSubmitOpen(false)}
      >
        <div className="rounded-md border border-border-subtle bg-subtle px-3.5 py-2.5 text-sm">
          <p className="text-xs text-text-secondary">
            {messages.storyForm.confirmSubmitModal.privacySummaryLabel}
          </p>
          <p className="mt-0.5 font-semibold text-text-primary">{privacyLabel}</p>
        </div>
      </ConfirmModal>

      {/* Confirm Discard Modal */}
      <ConfirmModal
        isOpen={isConfirmDiscardOpen}
        title={messages.storyForm.confirmDiscardModal.title}
        description={messages.storyForm.confirmDiscardModal.description}
        confirmLabel={messages.storyForm.confirmDiscardModal.confirm}
        cancelLabel={messages.storyForm.confirmDiscardModal.cancel}
        confirmVariant="warning"
        onConfirm={() => {
          setIsConfirmDiscardOpen(false);
          navigateHomeWithExit();
        }}
        onCancel={() => setIsConfirmDiscardOpen(false)}
      />

      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(file) => {
          void processPhotoFiles([file]);
        }}
      />
      </main>
    </div>
  );
}
