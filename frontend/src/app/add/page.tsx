'use client';

import { RouteGuard } from '@/components/auth/RouteGuard';
import { StoryForm } from '@/components/story/StoryForm';

export default function AddStoryPage() {
  return (
    <RouteGuard allowedRoles={['USER']}>
      <StoryForm mode="create" />
    </RouteGuard>
  );
}
