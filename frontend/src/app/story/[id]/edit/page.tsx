'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RouteGuard } from '@/components/auth/RouteGuard';
import { useAuth } from '@/components/providers/AuthProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import { StoryForm } from '@/components/story/StoryForm';
import { Skeleton } from '@/components/ui/Skeleton';
import { getStoryByIdApi } from '@/lib/api/stories.api';
import type { StoryItem } from '@/types/story';

function EditStoryContent() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const { messages } = useI18n();

  const [story, setStory] = useState<StoryItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getStoryByIdApi(params.id)
      .then((loaded) => {
        if (!active) return;
        if (user && loaded.author.id !== user.id) {
          setError(messages.storyForm.notOwner);
        } else {
          setStory(loaded);
        }
      })
      .catch(() => {
        if (active) setError(messages.storyForm.loadError);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [messages.storyForm.loadError, messages.storyForm.notOwner, params.id, user]);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-5 py-8 sm:px-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (error || !story) {
    return (
      <main className="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8">
        <div
          role="alert"
          className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
        >
          {error ?? messages.storyForm.loadError}
        </div>
      </main>
    );
  }

  return <StoryForm mode="edit" initialStory={story} />;
}

export default function EditStoryPage() {
  return (
    <RouteGuard allowedRoles={['USER']}>
      <EditStoryContent />
    </RouteGuard>
  );
}
