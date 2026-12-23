export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-subtle ${className}`} aria-hidden="true" />;
}

export function StoryCardSkeleton() {
  return (
    <div className="aspect-[4/5] w-full overflow-hidden rounded-card bg-surface shadow-sm">
      <Skeleton className="h-full w-full rounded-none" />
    </div>
  );
}
