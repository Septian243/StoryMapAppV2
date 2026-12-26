'use client';

import { Check, Compass, Flag, Send } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

function clampProgress(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function buildWindingTrailPath(
  x: number,
  yTop: number,
  yBottom: number,
  startDir: 1 | -1,
  railWidth: number,
): { d: string; waves: number } {
  const yStart = yTop;
  const yEnd = yBottom;
  const dy = Math.max(40, yEnd - yStart);
  const waves = dy > 360 ? 3 : 2;
  const step = dy / waves;
  // Keep peak swing safely inside narrow tablet (52px -> 12px swing) or desktop (80px -> 22px swing) rail
  const ctrlOffset = railWidth <= 60 ? 24 : 44;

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
  completeIcon?: 'check' | 'send';
}

export function MobileStepBadge({
  stepNumber,
  progress,
  isLocked = false,
  completeIcon = 'check',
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
        {isComplete ? (
          completeIcon === 'send' ? (
            <Send className="h-3.5 w-3.5" strokeWidth={2.3} />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          )
        ) : (
          stepNumber
        )}
      </span>
    </span>
  );
}

export interface TimelineStepConfig {
  stepNumber: number;
  progress: number;
  isLocked: boolean;
  completeIcon?: 'check' | 'send';
  content: ReactNode;
}

interface MeasuredCirclePoint {
  x: number;
  y: number;
}

interface MeasuredGeometry {
  railWidth: number;
  width: number;
  height: number;
  circles: MeasuredCirclePoint[];
}

interface FootprintStep {
  x: number;
  y: number;
  angle: number;
  side: 1 | -1;
  ratio: number;
}

interface FootprintTrailSegmentProps {
  d: string;
  progress: number;
  railWidth: number;
}

function FootprintTrailSegment({ d, progress, railWidth }: FootprintTrailSegmentProps) {
  const pathRef = useRef<SVGPathElement>(null);
  const [steps, setSteps] = useState<FootprintStep[]>([]);
  const clamped = clampProgress(progress);

  useEffect(() => {
    const pathEl = pathRef.current;
    if (
      !pathEl ||
      typeof pathEl.getTotalLength !== 'function' ||
      typeof pathEl.getPointAtLength !== 'function'
    ) {
      return;
    }

    const totalLength = pathEl.getTotalLength();
    if (!Number.isFinite(totalLength) || totalLength < 60) {
      setSteps([]);
      return;
    }

    const margin = 26;
    const spacing = 24;
    const usableLength = Math.max(0, totalLength - margin * 2);
    const count = Math.max(2, Math.floor(usableLength / spacing));
    const lateralMagnitude = railWidth <= 60 ? 3.5 : 4.5;
    const sampled: FootprintStep[] = [];

    for (let i = 0; i <= count; i += 1) {
      const ratio = count === 0 ? 1 : i / count;
      const dist = margin + ratio * usableLength;
      const pt = pathEl.getPointAtLength(dist);
      const ptBefore = pathEl.getPointAtLength(Math.max(0, dist - 2));
      const ptAfter = pathEl.getPointAtLength(Math.min(totalLength, dist + 2));

      const dx = ptAfter.x - ptBefore.x;
      const dy = ptAfter.y - ptBefore.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;

      // Perpendicular offset alternating left/right
      const side: 1 | -1 = i % 2 === 0 ? -1 : 1;
      const lateralOffset = lateralMagnitude * side;
      const x = pt.x + -uy * lateralOffset;
      const y = pt.y + ux * lateralOffset;

      // Footprint SVG points upward (-y); rotate +90deg relative to tangent vector
      const angle = (Math.atan2(uy, ux) * 180) / Math.PI + 90;

      sampled.push({ x, y, angle, side, ratio });
    }

    setSteps(sampled);
  }, [d, railWidth]);

  return (
    <g>
      <path ref={pathRef} d={d} fill="none" stroke="none" />
      {steps.map((step, index) => {
        const isVisible = clamped > 0 && (clamped >= 1 || step.ratio <= clamped);
        const delayMs = isVisible ? Math.min(index * 35, 380) : 0;

        return (
          <g
            key={`${index}-${step.x.toFixed(1)}-${step.y.toFixed(1)}`}
            transform={`translate(${step.x}, ${step.y}) rotate(${step.angle})`}
          >
            <g
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible
                  ? `scale(${step.side}, 1)`
                  : `scale(${step.side * 0.72}, 0.72)`,
                transition: 'opacity 320ms ease-out, transform 320ms ease-out',
                transitionDelay: `${delayMs}ms`,
              }}
            >
              {/* Minimalist shoe/footprint silhouette: curved forefoot + heel (~11px tall) */}
              <path
                d="M -2.2 -1.2 C -2.4 -4.1, -1.2 -5.8, 0.2 -5.8 C 1.7 -5.8, 2.5 -4.0, 2.2 -1.2 C 2.0 0.2, 1.3 0.7, 0 0.7 C -1.3 0.7, -2.0 0.2, -2.2 -1.2 Z"
                fill="var(--timeline-line-done)"
              />
              <path
                d="M -1.5 2.0 C -1.6 1.4, 1.6 1.4, 1.5 2.0 C 1.5 3.6, 1.0 4.8, 0 4.8 C -1.0 4.8, -1.5 3.6, -1.5 2.0 Z"
                fill="var(--timeline-line-done)"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}

const MOBILE_MINI_STEPS = [
  { x: 9.5, y: 7, side: -1 },
  { x: 18.5, y: 18, side: 1 },
  { x: 9.5, y: 29, side: -1 },
  { x: 18.5, y: 40, side: 1 },
] as const;

function MobileMiniFootprints({ progress }: { progress: number }) {
  const clamped = clampProgress(progress);
  if (clamped <= 0) return null;

  return (
    <svg
      viewBox="0 0 28 48"
      aria-hidden="true"
      className="mx-auto mt-1.5 h-12 w-7 md:hidden"
      fill="none"
    >
      {MOBILE_MINI_STEPS.map((step, idx) => {
        const ratio = idx / (MOBILE_MINI_STEPS.length - 1);
        const isVisible = clamped >= 1 || ratio <= clamped;
        return (
          <g
            key={idx}
            transform={`translate(${step.x}, ${step.y}) rotate(180)`}
            style={{
              opacity: isVisible ? 1 : 0,
              transition: 'opacity 300ms ease-out',
              transitionDelay: `${idx * 60}ms`,
            }}
          >
            <g transform={`scale(${step.side}, 1)`}>
              <path
                d="M -2.0 -1.0 C -2.2 -3.6, -1.1 -5.0, 0.2 -5.0 C 1.5 -5.0, 2.2 -3.5, 2.0 -1.0 C 1.8 0.2, 1.1 0.6, 0 0.6 C -1.1 0.6, -1.8 0.2, -2.0 -1.0 Z"
                fill="var(--timeline-line-done)"
              />
              <path
                d="M -1.3 1.8 C -1.4 1.3, 1.4 1.3, 1.3 1.8 C 1.3 3.2, 0.9 4.2, 0 4.2 C -0.9 4.2, -1.3 3.2, -1.3 1.8 Z"
                fill="var(--timeline-line-done)"
              />
            </g>
          </g>
        );
      })}
    </svg>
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
    let railWidth = 80;

    for (let i = 0; i < steps.length; i += 1) {
      const circleEl = circleRefs.current[i];
      if (!circleEl) return;
      const rect = circleEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (i === 0 && circleEl.parentElement) {
        const railRect = circleEl.parentElement.getBoundingClientRect();
        if (railRect.width > 0) {
          railWidth = railRect.width;
        }
      }

      circles.push({
        x: rect.left - containerRect.left + rect.width / 2,
        y: rect.top - containerRect.top + rect.height / 2,
      });
    }

    setGeometry({
      railWidth,
      width: Math.max(52, containerRect.width),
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

  const trailSegments = (() => {
    if (!geometry || geometry.circles.length < 2) return [];
    const results: { d: string; progress: number }[] = [];
    let currentStartDir: 1 | -1 = 1;

    for (let i = 0; i < geometry.circles.length - 1; i += 1) {
      const pA = geometry.circles[i]!;
      const pB = geometry.circles[i + 1]!;
      const seg = buildWindingTrailPath(
        (pA.x + pB.x) / 2,
        pA.y,
        pB.y,
        currentStartDir,
        geometry.railWidth,
      );
      results.push({ d: seg.d, progress: steps[i]?.progress ?? 0 });

      const lastDir: 1 | -1 = seg.waves % 2 === 1 ? currentStartDir : ((currentStartDir * -1) as 1 | -1);
      currentStartDir = (lastDir * -1) as 1 | -1;
    }

    return results;
  })();

  return (
    <div ref={containerRef} onAnimationEnd={measure} className="relative">
      {/* Single continuous SVG spanning all chapters without breaking across gaps */}
      {geometry && trailSegments.length > 0 && (
        <svg
          aria-hidden="true"
          className="animate-journal-ornaments pointer-events-none absolute inset-y-0 left-0 z-0 hidden h-full w-[52px] overflow-hidden motion-reduce:animate-none md:block lg:w-[80px]"
          fill="none"
        >
          {trailSegments.map((seg, idx) => (
            <FootprintTrailSegment
              key={idx}
              d={seg.d}
              progress={seg.progress}
              railWidth={geometry.railWidth}
            />
          ))}
        </svg>
      )}

      {steps.map((step, index) => {
        const clamped = clampProgress(step.progress);
        const isComplete = clamped >= 1;
        const ringDashOffset = 100 - Math.round(clamped * 100);

        return (
          <div
            key={step.stepNumber}
            id={`story-step-${step.stepNumber}`}
            onAnimationEnd={measure}
            style={{ animationDelay: `${(index + 1) * 65}ms` }}
            className="animate-journal-block scroll-mt-24 motion-reduce:animate-none"
          >
            <div className="grid grid-cols-1 items-stretch md:grid-cols-[52px_1fr] md:gap-3 lg:grid-cols-[80px_1fr] lg:gap-4">
              {/* Desktop/Tablet Step Circle (Centered Vertically to Chapter) */}
              <div
                className="hidden w-[52px] items-center justify-center md:flex lg:w-[80px]"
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
                      step.completeIcon === 'send' ? (
                        <Send className="h-4 w-4" strokeWidth={2.3} />
                      ) : (
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      )
                    ) : (
                      step.stepNumber
                    )}
                  </span>
                </div>
              </div>

              {/* Chapter Content */}
              <div className="min-w-0">{step.content}</div>
            </div>

            {index < steps.length - 1 && (
              <div
                aria-hidden="true"
                className="grid grid-cols-1 md:grid-cols-[52px_1fr] md:gap-3 lg:grid-cols-[80px_1fr] lg:gap-4"
              >
                <div className="hidden md:block" />
                <div className="my-3">
                  <div className="flex items-center gap-3.5">
                    <div className="h-px flex-1 border-t border-dashed border-[var(--journal-divider-color)] [mask-image:linear-gradient(to_right,transparent,black_30%,black)]" />
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center text-accent/55">
                      {index === 0 ? (
                        <Send className="h-3.5 w-3.5" />
                      ) : index === 1 ? (
                        <Compass className="h-3.5 w-3.5" />
                      ) : (
                        <Flag className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="h-px flex-1 border-t border-dashed border-[var(--journal-divider-color)] [mask-image:linear-gradient(to_left,transparent,black_30%,black)]" />
                  </div>
                  <MobileMiniFootprints progress={step.progress} />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
