import { Platform } from 'react-native';

export type LatLng = { latitude: number; longitude: number };

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle ("as the crow flies") distance in km, using the haversine formula. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "850 m", "3.2 km", "42 km", "2,140 km". */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString('en-AU')} km`;
}

/**
 * A link that opens directions in the phone's own maps app (Apple Maps on iOS,
 * Google Maps or the chosen app on Android) or Google Maps on the web.
 */
export function directionsUrl(to: LatLng & { label: string }, os: string = Platform.OS): string {
  const coords = `${to.latitude},${to.longitude}`;
  const label = encodeURIComponent(to.label);
  if (os === 'ios') return `maps://?daddr=${coords}&q=${label}`;
  if (os === 'android') return `geo:0,0?q=${coords}(${label})`;
  return `https://www.google.com/maps/dir/?api=1&destination=${coords}`;
}
