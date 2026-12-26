import L from 'leaflet';
import { toCloudinaryThumbnailUrl } from '@/lib/cloudinary';
import type { MapPinItem } from '@/types/story';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function resolveSafeColor(colorHex: string | undefined): string {
  if (colorHex && HEX_COLOR_REGEX.test(colorHex)) {
    return colorHex;
  }
  return '#3A7359';
}

export function createPhotoPinIcon(pin: MapPinItem, isSelected: boolean): L.DivIcon {
  const safeColor = resolveSafeColor(pin.category.colorHex);
  const thumbUrl = toCloudinaryThumbnailUrl(pin.thumbnailUrl, 'w_100,h_100,c_fill,q_auto,f_auto');
  const safeTitle = escapeHtml(pin.title);

  const scale = isSelected ? 'transform:scale(1.12);' : '';
  const shadow = isSelected
    ? 'box-shadow:0 8px 20px rgba(0,0,0,0.34);'
    : 'box-shadow:0 4px 12px rgba(0,0,0,0.22);';

  const mediaHtml = thumbUrl
    ? `<img src="${escapeHtml(thumbUrl)}" alt="${safeTitle}" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:9999px;" />`
    : `<div style="width:100%;height:100%;border-radius:9999px;background:${safeColor};display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:700;font-size:14px;">${escapeHtml(pin.title.slice(0, 1).toUpperCase() || 'S')}</div>`;

  const html = `
    <div style="position:relative;width:44px;height:52px;display:flex;flex-direction:column;align-items:center;${scale}transition:transform 180ms ease;">
      <div style="width:44px;height:44px;border-radius:9999px;border:3px solid ${safeColor};background:#ffffff;padding:2px;overflow:hidden;${shadow}">
        ${mediaHtml}
      </div>
      <div style="width:0;height:0;margin-top:-2px;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${safeColor};"></div>
    </div>
  `;

  return L.divIcon({
    className: 'storymap-photo-pin',
    html,
    iconSize: [44, 52],
    iconAnchor: [22, 52],
    popupAnchor: [0, -52],
  });
}

export function createClusterIcon(cluster: { getChildCount: () => number }): L.DivIcon {
  const count = cluster.getChildCount();
  const size = count >= 50 ? 52 : count >= 10 ? 48 : 44;

  const html = `
    <div style="width:${size}px;height:${size}px;border-radius:9999px;background:var(--accent-primary, #3A7359);border:3px solid var(--bg-surface, #FFFFFF);color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 6px 16px rgba(0,0,0,0.24);">
      ${count}
    </div>
  `;

  return L.divIcon({
    className: 'storymap-cluster-pin',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}
