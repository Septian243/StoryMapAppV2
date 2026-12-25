import { apiFetch } from '@/lib/api';
import type { Category } from '@/types/story';

export async function getCategoriesApi(): Promise<Category[]> {
  const data = await apiFetch<{ categories: Category[] }>('/categories', { token: null });
  return data.categories;
}
