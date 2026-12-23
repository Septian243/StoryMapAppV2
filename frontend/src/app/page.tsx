import { ThemeToggle } from '@/components/layout/ThemeToggle';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-text-primary">
        StoryMapApp
      </h1>
      <p className="max-w-md text-base text-text-secondary">
        Editorial Travel Journal — Light &amp; Dark Design System Ready.
      </p>
      <ThemeToggle />
    </main>
  );
}
