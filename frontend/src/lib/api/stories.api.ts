import { apiFetch } from '@/lib/api';
import type { StoryItem } from '@/types/story';

export async function getStoryByIdApi(id: string): Promise<StoryItem> {
  const data = await apiFetch<{ story: StoryItem }>(`/stories/${id}`);
  return data.story;
}

export async function createStoryApi(formData: FormData): Promise<StoryItem> {
  const data = await apiFetch<{ story: StoryItem }>('/stories', {
    method: 'POST',
    body: formData,
  });
  return data.story;
}

export async function updateStoryApi(id: string, formData: FormData): Promise<StoryItem> {
  const data = await apiFetch<{ story: StoryItem }>(`/stories/${id}`, {
    method: 'PATCH',
    body: formData,
  });
  return data.story;
}

export async function deleteStoryApi(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/stories/${id}`, {
    method: 'DELETE',
  });
}
