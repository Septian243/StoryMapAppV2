import { LocationPrivacy } from '@prisma/client';

export interface DisplayCoordinates {
  displayLat: number;
  displayLng: number;
}

const EARTH_RADIUS_KM = 6371;
const MIN_FUZZ_KM = 1.5;
const MAX_FUZZ_KM = 3.0;

export function computeDisplayCoordinates(
  exactLat: number,
  exactLng: number,
  privacy: LocationPrivacy,
): DisplayCoordinates {
  if (privacy === LocationPrivacy.EXACT) {
    return { displayLat: exactLat, displayLng: exactLng };
  }

  const distanceKm = MIN_FUZZ_KM + Math.random() * (MAX_FUZZ_KM - MIN_FUZZ_KM);
  const angleRad = Math.random() * 2 * Math.PI;

  const deltaLatDeg = ((distanceKm * Math.cos(angleRad)) / EARTH_RADIUS_KM) * (180 / Math.PI);
  const clampedLat = Math.max(-89.9, Math.min(89.9, exactLat + deltaLatDeg));

  const cosLat = Math.max(0.01, Math.cos((exactLat * Math.PI) / 180));
  const deltaLngDeg =
    ((distanceKm * Math.sin(angleRad)) / (EARTH_RADIUS_KM * cosLat)) * (180 / Math.PI);

  let wrappedLng = exactLng + deltaLngDeg;
  if (wrappedLng > 180) wrappedLng -= 360;
  if (wrappedLng < -180) wrappedLng += 360;

  return {
    displayLat: Number(clampedLat.toFixed(6)),
    displayLng: Number(wrappedLng.toFixed(6)),
  };
}
