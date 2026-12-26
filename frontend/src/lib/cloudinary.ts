export interface MapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function toCloudinaryThumbnailUrl(
  url: string | null | undefined,
  transform = 'w_100,h_100,c_fill,q_auto,f_auto',
): string | null {
  if (!url) return null;

  const marker = '/image/upload/';
  if (!url.includes('res.cloudinary.com') || !url.includes(marker)) {
    return url;
  }

  if (url.includes(`${marker}${transform}/`)) {
    return url;
  }

  return url.replace(marker, `${marker}${transform}/`);
}

export function formatBoundsParam(bounds: MapBounds): string {
  const south = Number(clamp(bounds.south, -90, 90).toFixed(6));
  const west = Number(clamp(bounds.west, -180, 180).toFixed(6));
  const north = Number(clamp(bounds.north, -90, 90).toFixed(6));
  const east = Number(clamp(bounds.east, -180, 180).toFixed(6));
  return `${south},${west},${north},${east}`;
}
