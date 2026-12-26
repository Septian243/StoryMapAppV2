export function formatRelativeTime(
  isoDate: string,
  locale: 'id' | 'en',
  labels: {
    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
    daysAgo: string;
  },
): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return labels.justNow;
  if (diffMin < 60) return labels.minutesAgo.replace('{n}', String(diffMin));

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return labels.hoursAgo.replace('{n}', String(diffHours));

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return labels.daysAgo.replace('{n}', String(diffDays));

  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
