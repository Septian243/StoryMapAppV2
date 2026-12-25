'use client';

import { Camera, ImagePlus, Star, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { LocationPicker } from '@/components/map/LocationPicker';
import { useI18n } from '@/components/providers/I18nProvider';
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
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const clientTempIdRef = useRef<string>(generateTempId());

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
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState(false);
  const [isConfirmDiscardOpen, setIsConfirmDiscardOpen] = useState(false);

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

  const handlePhotoFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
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
      router.push('/');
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
    if (isDirty) {
      setIsConfirmDiscardOpen(true);
      return;
    }
    router.back();
  };

  const privacyLabel =
    privacy === 'EXACT'
      ? messages.storyForm.privacyExactTitle
      : messages.storyForm.privacyApproximateTitle;

  return (
    <main className="mx-auto max-w-[760px] px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-semibold text-text-primary">
          {mode === 'create' ? messages.storyForm.createTitle : messages.storyForm.editTitle}
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">
          {mode === 'create' ? messages.storyForm.createSubtitle : messages.storyForm.editSubtitle}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handlePreSubmit} className="space-y-6" noValidate>
        {/* Multi-photo upload & cover picker */}
        <section className="space-y-3 rounded-card border border-border-subtle bg-surface p-4 sm:p-5">
          <div>
            <p className="text-sm font-semibold text-text-primary">
              {messages.storyForm.photosLabel}
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">{messages.storyForm.photosHint}</p>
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
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handlePhotoFiles(e)}
            className="hidden"
            aria-label={messages.storyForm.takePhoto}
          />

          <div className="flex flex-wrap gap-2.5">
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
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{messages.storyForm.takePhoto}</span>
            </Button>

            {isCompressing && (
              <span className="self-center text-xs text-text-secondary">
                {messages.storyForm.compressing}
              </span>
            )}
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
              {photos.map((photo, index) => {
                const isCover = photo.localId === coverLocalId;
                return (
                  <div
                    key={photo.localId}
                    className={`group relative aspect-[4/3] overflow-hidden rounded-md border ${
                      isCover ? 'border-accent ring-2 ring-accent/30' : 'border-border-subtle'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt={`Story photo ${index + 1}`}
                      className="h-full w-full object-cover"
                    />

                    {isCover && (
                      <span className="absolute left-2 top-2 rounded-pill bg-accent px-2 py-0.5 text-[11px] font-medium text-white shadow-sm">
                        {messages.storyForm.coverBadge}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(photo.localId)}
                      aria-label={messages.storyForm.removePhoto}
                      className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-status-danger"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {!isCover && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoverLocalId(photo.localId);
                          setIsDirty(true);
                        }}
                        className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-pill bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-accent"
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>{messages.storyForm.setAsCover}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Title & Category */}
        <section className="space-y-4 rounded-card border border-border-subtle bg-surface p-4 sm:p-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="story-title" className="text-sm font-medium text-text-primary">
                {messages.storyForm.titleLabel}
              </label>
              <span className="text-xs text-text-muted">{title.length} / 120</span>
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
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="story-category" className="text-sm font-medium text-text-primary">
              {messages.storyForm.categoryLabel}
            </label>
            <select
              id="story-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setIsDirty(true);
              }}
              className="min-h-[44px] w-full rounded-md border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              required
            >
              <option value="">{messages.storyForm.categoryPlaceholder}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {locale === 'id' ? cat.nameId : cat.nameEn}
                </option>
              ))}
            </select>
          </div>

          {/* Story Narrative */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="story-content" className="text-sm font-medium text-text-primary">
                {messages.storyForm.contentLabel}
              </label>
              <span
                className={`text-xs ${content.length > 3000 ? 'font-medium text-status-danger' : 'text-text-muted'}`}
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
              className="w-full rounded-md border border-border-subtle bg-surface px-3.5 py-2.5 text-base leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              required
            />
          </div>
        </section>

        {/* Location & Privacy */}
        <LocationPicker
          lat={lat}
          lng={lng}
          locationName={locationName}
          privacy={privacy}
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

        {/* Action Buttons */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleCancelClick}>
            {messages.storyForm.cancel}
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {mode === 'create' ? messages.storyForm.publish : messages.storyForm.saveChanges}
          </Button>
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
          router.back();
        }}
        onCancel={() => setIsConfirmDiscardOpen(false)}
      />
    </main>
  );
}
