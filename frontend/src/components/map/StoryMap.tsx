'use client';

import dynamic from 'next/dynamic';
import type { StoryMapProps } from '@/components/map/StoryMapClient';
import { Skeleton } from '@/components/ui/Skeleton';

const StoryMapClient = dynamic(() => import('./StoryMapClient'), {
  ssr: false,
  loading: () => (
    <Skeleton
      data-testid="story-map-skeleton"
      className="h-[55vh] min-h-[420px] max-h-[560px] w-full rounded-card"
    />
  ),
});

export type { MapBounds } from '@/lib/cloudinary';
export type { StoryMapProps };

export function StoryMap(props: StoryMapProps) {
  return <StoryMapClient {...props} />;
}
