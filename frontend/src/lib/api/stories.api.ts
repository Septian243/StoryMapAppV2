import { apiFetch } from '@/lib/api';
import type { MapPinItem, StoryItem } from '@/types/story';

export interface GetMapPinsParams {
  bounds?: string;
  search?: string;
  category?: string;
}

export async function getMapPinsApi(
  params?: GetMapPinsParams,
  signal?: AbortSignal,
): Promise<MapPinItem[]> {
  const searchParams = new URLSearchParams();
  if (params?.bounds) searchParams.set('bounds', params.bounds);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.category) searchParams.set('category', params.category);

  const qs = searchParams.toString();
  const data = await apiFetch<{ pins: MapPinItem[] }>(
    `/stories/map-pins${qs ? `?${qs}` : ''}`,
    { signal },
  );
  return data.pins;
}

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
