'use client';

import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';

export type SheetSnapPoint = 'peek' | 'half' | 'full';

export interface MobileBottomSheetProps {
  storyCount: number;
  headerRight?: ReactNode;
  children: ReactNode;
}

const SNAP_HEIGHT_CLASSES: Record<SheetSnapPoint, string> = {
  peek: 'h-[112px]',
  half: 'h-[54vh]',
  full: 'h-[calc(100vh-76px)]',
};

export function MobileBottomSheet({
  storyCount,
  headerRight,
  children,
}: MobileBottomSheetProps) {
  const { messages } = useI18n();
  const [snap, setSnap] = useState<SheetSnapPoint>('half');
  const dragStartYRef = useRef<number | null>(null);
  const draggedRef = useRef(false);

  const cycleSnap = () => {
    setSnap((prev) => {
      if (prev === 'peek') return 'half';
      if (prev === 'half') return 'full';
      return 'peek';
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = event.clientY;
    draggedRef.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    if (Math.abs(event.clientY - dragStartYRef.current) > 12) {
      draggedRef.current = true;
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const deltaY = event.clientY - dragStartYRef.current;
    dragStartYRef.current = null;

    if (deltaY < -40) {
      // Dragged up
      setSnap((prev) => (prev === 'peek' ? 'half' : 'full'));
    } else if (deltaY > 40) {
      // Dragged down
      setSnap((prev) => (prev === 'full' ? 'half' : 'peek'));
    }
  };

  return (
    <section
      data-testid="mobile-bottom-sheet"
      data-snap={snap}
      className={`fixed inset-x-0 bottom-0 z-[460] flex flex-col rounded-t-[24px] border-t border-border-subtle bg-surface shadow-md transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden ${SNAP_HEIGHT_CLASSES[snap]}`}
    >
      {/* Drag Handle & Summary Header */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="shrink-0 touch-none select-none border-b border-border-subtle/70 px-4 pb-3 pt-2.5"
      >
        <button
          type="button"
          onClick={() => {
            if (!draggedRef.current) {
              cycleSnap();
            }
          }}
          aria-label={messages.home.sheetToggleLabel}
          className="mx-auto mb-2 flex h-5 w-16 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="h-1.5 w-10 rounded-full bg-border-subtle" />
        </button>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text-primary">
              {messages.home.storiesInArea.replace('{count}', String(storyCount))}
            </p>
            {snap === 'peek' && (
              <p className="truncate text-xs text-text-muted">{messages.home.sheetPeekHint}</p>
            )}
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
      </div>

      {/* Scrollable Feed Content */}
      <div className="journal-scrollbar flex-1 overflow-y-auto px-4 pb-8 pt-4">{children}</div>
    </section>
  );
}
