'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { OSM_TILE_ATTRIBUTION, OSM_TILE_URL } from '@/lib/map-tiles';
import type { LocationPrivacy } from '@/types/story';

export interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  privacy: LocationPrivacy;
  onSelectPoint: (lat: number, lng: number) => void;
}

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456];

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
  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: 'storymap-picker-pin',
        html: `<svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.28));"><ellipse cx="17" cy="41.5" rx="6" ry="2.2" fill="rgba(0,0,0,0.22)"/><path d="M17 2C9.268 2 3 8.268 3 16c0 9.65 11.44 21.85 13.34 23.82a.92.92 0 0 0 1.32 0C19.56 37.85 31 25.65 31 16 31 8.268 24.732 2 17 2Z" fill="#EA4335" stroke="#C5221F" stroke-width="1.2"/><circle cx="17" cy="15.5" r="5.5" fill="#B31412"/></svg>`,
        iconSize: [34, 44],
        iconAnchor: [17, 42],
      }),
    [],
  );

  const center: [number, number] = lat !== null && lng !== null ? [lat, lng] : DEFAULT_CENTER;

  return (
    <MapContainer
      center={center}
      zoom={lat !== null && lng !== null ? 13 : 5}
      className="storymap-leaflet z-0 h-[300px] w-full rounded-xl sm:h-[340px]"
      scrollWheelZoom={true}
    >
      <TileLayer attribution={OSM_TILE_ATTRIBUTION} url={OSM_TILE_URL} maxZoom={19} />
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
