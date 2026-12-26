'use client';

import { useI18n } from '@/components/providers/I18nProvider';
import type { Category } from '@/types/story';

export interface CategoryPillBarProps {
  categories: Category[];
  selectedSlug: string;
  onSelectCategory: (slug: string) => void;
  compact?: boolean;
}

export function CategoryPillBar({
  categories,
  selectedSlug,
  onSelectCategory,
  compact = false,
}: CategoryPillBarProps) {
  const { locale, messages } = useI18n();

  return (
    <div
      role="group"
      aria-label={messages.storyForm.categoryLabel}
      className="journal-scrollbar flex items-center gap-2 overflow-x-auto py-1"
    >
      <button
        type="button"
        aria-pressed={selectedSlug === ''}
        onClick={() => onSelectCategory('')}
        className={`inline-flex shrink-0 items-center rounded-pill border px-3.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          compact ? 'min-h-[36px] text-xs' : 'min-h-[40px] text-sm'
        } ${
          selectedSlug === ''
            ? 'border-accent bg-accent text-white shadow-sm'
            : 'border-border-subtle bg-surface/90 text-text-secondary hover:border-accent/40 hover:text-text-primary'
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
            className={`inline-flex shrink-0 items-center gap-2 rounded-pill border px-3.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              compact ? 'min-h-[36px] text-xs' : 'min-h-[40px] text-sm'
            } ${
              isActive
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border-subtle bg-surface/90 text-text-secondary hover:border-accent/40 hover:text-text-primary'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: cat.colorHex }}
              aria-hidden="true"
            />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
