'use client';

import { Camera, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';

export interface CameraCaptureModalProps {
  isOpen: boolean;
  onCapture: (file: File) => void;
  onClose: () => void;
}

export function CameraCaptureModal({ isOpen, onCapture, onClose }: CameraCaptureModalProps) {
  const { messages } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    const activeStream = streamRef.current;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    stopStream();
    onClose();
  }, [onClose, stopStream]);

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      stopStream();
      setErrorMessage(null);
      setIsStarting(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (!cancelled) {
          setErrorMessage(messages.storyForm.cameraModal.errorUnsupported);
          setIsStarting(false);
        }
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch (constraintErr) {
          if (
            constraintErr instanceof DOMException &&
            (constraintErr.name === 'NotAllowedError' ||
              constraintErr.name === 'PermissionDeniedError' ||
              constraintErr.name === 'NotFoundError')
          ) {
            throw constraintErr;
          }
          // Fallback for desktop webcams that reject facingMode constraints
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter((d) => d.kind === 'videoinput');
            if (!cancelled) {
              setHasMultipleCameras(videoInputs.length > 1);
            }
          } catch {
            // Non-critical device enumeration failure
          }
        }
      } catch (err) {
        if (cancelled) return;
        const errName =
          err instanceof Error || err instanceof DOMException ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setErrorMessage(messages.storyForm.cameraModal.errorPermission);
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setErrorMessage(messages.storyForm.cameraModal.errorNotFound);
        } else {
          setErrorMessage(messages.storyForm.cameraModal.errorGeneric);
        }
      } finally {
        if (!cancelled) {
          setIsStarting(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [
    facingMode,
    isOpen,
    messages.storyForm.cameraModal.errorGeneric,
    messages.storyForm.cameraModal.errorNotFound,
    messages.storyForm.cameraModal.errorPermission,
    messages.storyForm.cameraModal.errorUnsupported,
    stopStream,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, isOpen]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || isCapturing) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 960;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsCapturing(true);
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        setIsCapturing(false);
        if (!blob) return;
        const file = new File([blob], `camera-photo-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.92,
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 id="camera-modal-title" className="font-serif text-lg font-semibold text-text-primary">
              {messages.storyForm.cameraModal.title}
            </h3>
            <p className="mt-0.5 text-xs text-text-secondary">
              {messages.storyForm.cameraModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={messages.storyForm.cameraModal.close}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border-subtle bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />

          {isStarting && !errorMessage && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs font-medium text-white">
              {messages.storyForm.cameraModal.loading}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="absolute inset-0 flex items-center justify-center bg-surface/95 p-6 text-center text-sm text-status-danger"
            >
              {errorMessage}
            </div>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            {hasMultipleCameras && !errorMessage && (
              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-text-primary transition-colors hover:bg-subtle"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.storyForm.cameraModal.switchCamera}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-[var(--nav-ghost-hover-bg)] hover:text-[var(--nav-ghost-hover-text)]"
            >
              {messages.storyForm.cameraModal.close}
            </button>

            <button
              type="button"
              disabled={isStarting || isCapturing || Boolean(errorMessage)}
              onClick={handleCapture}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[var(--cta-write-hover-bg)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{messages.storyForm.cameraModal.capture}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
