'use client';

import { useI18n } from '@/components/providers/I18nProvider';
import type { Category } from '@/types/story';

export interface CategoryPillBarProps {
  categories: Category[];
  selectedSlug: string;
  onSelectCategory: (slug: string) => void;
}

export function CategoryPillBar({
  categories,
  selectedSlug,
  onSelectCategory,
}: CategoryPillBarProps) {
  const { locale, messages } = useI18n();

  return (
    <div
      role="group"
      aria-label={messages.storyForm.categoryLabel}
      className="atlas-no-scrollbar flex w-full items-center gap-1 overflow-x-auto px-2.5 py-2 sm:justify-center"
    >
      <button
        type="button"
        aria-pressed={selectedSlug === ''}
        onClick={() => onSelectCategory('')}
        className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
          selectedSlug === ''
            ? 'bg-accent text-white shadow-sm'
            : 'text-text-primary hover:bg-[var(--atlas-tab-hover-bg)]'
        }`}
      >
        {messages.home.allCategories}
      </button>

      {categories.map((cat) => {
        const isActive = selectedSlug === cat.slug;
        const name = locale === 'id' ? cat.nameId : cat.nameEn;

        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectCategory(isActive ? '' : cat.slug)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
              isActive
                ? 'bg-accent text-white shadow-sm'
                : 'text-text-primary hover:bg-[var(--atlas-tab-hover-bg)]'
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
