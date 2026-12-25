'use client';

import { Check } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';

function clampProgress(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function buildWindingTrailPath(
  x: number,
  yTop: number,
  yBottom: number,
  startDir: 1 | -1,
): { d: string; waves: number } {
  const yStart = yTop + 26;
  const yEnd = yBottom - 26;
  const dy = Math.max(40, yEnd - yStart);
  const waves = dy > 360 ? 3 : 2;
  const step = dy / waves;
  // Quadratic Bézier peak excursion is ctrlOffset / 2 = 22px (safely inside 80px rail)
  const ctrlOffset = 44;

  const segments = [
    `M ${x} ${yStart}`,
    `Q ${x + startDir * ctrlOffset} ${yStart + step / 2} ${x} ${yStart + step}`,
  ];

  for (let i = 2; i <= waves; i += 1) {
    const nextY = i === waves ? yEnd : yStart + i * step;
    segments.push(`T ${x} ${nextY}`);
  }

  return { d: segments.join(' '), waves };
}

export interface MobileStepBadgeProps {
  stepNumber: number;
  progress: number;
  isLocked?: boolean;
}

export function MobileStepBadge({
  stepNumber,
  progress,
  isLocked = false,
}: MobileStepBadgeProps) {
  const clamped = clampProgress(progress);
  const isComplete = clamped >= 1;
  const dashOffset = 100 - Math.round(clamped * 100);

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-opacity duration-300 md:hidden ${
        isLocked ? 'opacity-55' : 'opacity-100'
      }`}
    >
      <svg
        viewBox="0 0 28 28"
        className="absolute inset-0 h-full w-full -rotate-90"
        fill="none"
      >
        <circle
          cx="14"
          cy="14"
          r="12"
          stroke={isComplete ? 'var(--accent-primary)' : 'var(--border-subtle)'}
          strokeWidth="2"
          fill={isComplete ? 'var(--accent-primary)' : 'var(--bg-subtle)'}
          className="transition-colors duration-300"
        />
        {!isComplete && clamped > 0 && (
          <circle
            cx="14"
            cy="14"
            r="12"
            pathLength={100}
            stroke="var(--accent-primary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 300ms ease-out' }}
          />
        )}
      </svg>
      <span
        className={`relative z-10 text-xs font-semibold transition-colors duration-300 ${
          isComplete ? 'text-white' : clamped > 0 ? 'text-accent' : 'text-text-secondary'
        }`}
      >
        {isComplete ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : stepNumber}
      </span>
    </span>
  );
}

export interface TimelineStepConfig {
  stepNumber: number;
  progress: number;
  isLocked: boolean;
  content: ReactNode;
}

interface MeasuredCirclePoint {
  x: number;
  y: number;
}

interface MeasuredGeometry {
  width: number;
  height: number;
  circles: MeasuredCirclePoint[];
}

interface SingleCurveProps {
  d: string;
  progress: number;
  width: number;
  height: number;
}

function ContinuousDashedCurve({ d, progress, width, height }: SingleCurveProps) {
  const maskId = useId();
  const clamped = clampProgress(progress);
  const dashOffset = 100 - Math.round(clamped * 100);

  return (
    <>
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={width}
          height={height}
        >
          <path
            d={d}
            pathLength={100}
            stroke="white"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 500ms ease-out',
            }}
          />
        </mask>
      </defs>
      <path
        d={d}
        stroke="var(--timeline-line-done)"
        strokeWidth="2"
        strokeDasharray="6 6"
        strokeLinecap="round"
        mask={`url(#${maskId})`}
        style={{
          opacity: clamped <= 0 ? 0 : 1,
          transition: 'opacity 250ms ease-out',
        }}
      />
    </>
  );
}

export interface StoryStepTimelineProps {
  steps: TimelineStepConfig[];
}

export function StoryStepTimeline({ steps }: StoryStepTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const circleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [geometry, setGeometry] = useState<MeasuredGeometry | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const circles: MeasuredCirclePoint[] = [];

    for (let i = 0; i < steps.length; i += 1) {
      const circleEl = circleRefs.current[i];
      if (!circleEl) return;
      const rect = circleEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      circles.push({
        x: rect.left - containerRect.left + rect.width / 2,
        y: rect.top - containerRect.top + rect.height / 2,
      });
    }

    setGeometry({
      width: Math.max(80, containerRect.width),
      height: Math.max(1, containerRect.height),
      circles,
    });
  }, [steps.length]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      measure();
    });

    const onResize = () => measure();
    window.addEventListener('resize', onResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => measure());
      observer.observe(containerRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [measure]);

  const seg1 = (() => {
    if (!geometry || geometry.circles.length < 2) return null;
    const p1 = geometry.circles[0]!;
    const p2 = geometry.circles[1]!;
    return buildWindingTrailPath((p1.x + p2.x) / 2, p1.y, p2.y, 1);
  })();

  const seg2 = (() => {
    if (!geometry || geometry.circles.length < 3 || !seg1) return null;
    const p2 = geometry.circles[1]!;
    const p3 = geometry.circles[2]!;
    const seg2StartDir: 1 | -1 = seg1.waves % 2 === 0 ? 1 : -1;
    return buildWindingTrailPath((p2.x + p3.x) / 2, p2.y, p3.y, seg2StartDir);
  })();

  const curve1To2 = seg1?.d ?? null;
  const curve2To3 = seg2?.d ?? null;

  return (
    <div ref={containerRef} className="relative space-y-6">
      {/* Single continuous SVG spanning all 3 cards without breaking across gaps */}
      {geometry && (curve1To2 || curve2To3) && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden h-full w-[80px] overflow-visible md:block"
          fill="none"
        >
          {curve1To2 && steps[0] && (
            <ContinuousDashedCurve
              d={curve1To2}
              progress={steps[0].progress}
              width={geometry.width}
              height={geometry.height}
            />
          )}
          {curve2To3 && steps[1] && (
            <ContinuousDashedCurve
              d={curve2To3}
              progress={steps[1].progress}
              width={geometry.width}
              height={geometry.height}
            />
          )}
        </svg>
      )}

      {steps.map((step, index) => {
        const clamped = clampProgress(step.progress);
        const isComplete = clamped >= 1;
        const ringDashOffset = 100 - Math.round(clamped * 100);

        return (
          <div
            key={step.stepNumber}
            className="grid grid-cols-1 items-stretch md:grid-cols-[80px_1fr] md:gap-4"
          >
            {/* Desktop Step Circle (Centered Vertically to Card) */}
            <div
              className="hidden w-[80px] items-center justify-center md:flex"
              aria-hidden="true"
            >
              <div
                ref={(el) => {
                  circleRefs.current[index] = el;
                }}
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-opacity duration-300 ${
                  step.isLocked ? 'opacity-50' : 'opacity-100'
                }`}
              >
                <svg
                  viewBox="0 0 40 40"
                  className="absolute inset-0 h-full w-full -rotate-90"
                  fill="none"
                >
                  <circle
                    cx="20"
                    cy="20"
                    r="18"
                    stroke={isComplete ? 'var(--accent-primary)' : 'var(--border-subtle)'}
                    strokeWidth="2.5"
                    fill={isComplete ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                    className="transition-colors duration-300"
                  />
                  {!isComplete && clamped > 0 && (
                    <circle
                      cx="20"
                      cy="20"
                      r="18"
                      pathLength={100}
                      stroke="var(--accent-primary)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="100"
                      strokeDashoffset={ringDashOffset}
                      style={{ transition: 'stroke-dashoffset 300ms ease-out' }}
                    />
                  )}
                </svg>
                <span
                  className={`relative z-10 text-sm font-semibold transition-colors duration-300 ${
                    isComplete
                      ? 'text-white'
                      : clamped > 0
                        ? 'text-accent'
                        : 'text-text-secondary'
                  }`}
                >
                  {isComplete ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    step.stepNumber
                  )}
                </span>
              </div>
            </div>

            {/* Card Content */}
            <div className="min-w-0">{step.content}</div>
          </div>
        );
      })}
    </div>
  );
}
