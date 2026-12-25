'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { useTheme } from '@/components/providers/ThemeProvider';
import type { LocationPrivacy } from '@/types/story';

export interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  privacy: LocationPrivacy;
  onSelectPoint: (lat: number, lng: number) => void;
}

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456];

const LIGHT_TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const DARK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

function MapClickHandler({ onSelectPoint }: { onSelectPoint: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onSelectPoint(Number(event.latlng.lat.toFixed(6)), Number(event.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function MapCenterUpdater({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();

  useEffect(() => {
    if (lat !== null && lng !== null) {
      map.setView([lat, lng], Math.max(map.getZoom(), 13), { animate: true });
    }
  }, [lat, lng, map]);

  return null;
}

export default function LocationPickerMap({
  lat,
  lng,
  privacy,
  onSelectPoint,
}: LocationPickerMapProps) {
  const { theme } = useTheme();

  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: 'storymap-picker-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#3A7359;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.35);"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    [],
  );

  const center: [number, number] = lat !== null && lng !== null ? [lat, lng] : DEFAULT_CENTER;

  return (
    <MapContainer
      center={center}
      zoom={lat !== null && lng !== null ? 13 : 5}
      className="h-[300px] w-full rounded-xl z-0 sm:h-[340px]"
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>'
        url={theme === 'dark' ? DARK_TILE_URL : LIGHT_TILE_URL}
      />
      <MapClickHandler onSelectPoint={onSelectPoint} />
      <MapCenterUpdater lat={lat} lng={lng} />

      {lat !== null && lng !== null && (
        <>
          <Marker position={[lat, lng]} icon={pinIcon} />
          {privacy === 'APPROXIMATE' && (
            <Circle
              center={[lat, lng]}
              radius={2000}
              pathOptions={{
                color: '#3A7359',
                fillColor: '#3A7359',
                fillOpacity: 0.16,
                weight: 1.5,
              }}
            />
          )}
        </>
      )}
    </MapContainer>
  );
}
