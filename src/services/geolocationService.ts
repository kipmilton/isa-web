import { PickedLocation } from '@/types/delivery';

const MAX_ACCEPTABLE_ACCURACY_M = 200;

export const LOCATION_OFF_MESSAGE =
  'Please allow location access in your browser or search for your delivery location manually.';

export interface GpsResult {
  latitude: number;
  longitude: number;
  accuracy: number;
  lowAccuracy: boolean;
}

/** Web GPS implementation with high accuracy and graceful fallback */
export async function getCurrentPosition(): Promise<GpsResult> {
  return await new Promise<GpsResult>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error(LOCATION_OFF_MESSAGE));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const accuracy = pos.coords.accuracy ?? 9999;
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy,
          lowAccuracy: accuracy > MAX_ACCEPTABLE_ACCURACY_M,
        });
      },
      () => reject(new Error(LOCATION_OFF_MESSAGE)),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}

const MAPS_KEY =
  (import.meta as any).env?.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY ||
  '';

export const hasMapsKey = Boolean(MAPS_KEY);

/**
 * Reverse geocode a coordinate into a human-readable address.
 * Uses Google Maps if configured, or falls back to BigDataCloud / OpenStreetMap reverse geocoder.
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ address: string; placeId?: string }> {
  if (MAPS_KEY) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${MAPS_KEY}`
      );
      if (res.ok) {
        const json = await res.json();
        const best = json?.results?.[0];
        if (best?.formatted_address) {
          return { address: best.formatted_address, placeId: best.place_id };
        }
      }
    } catch {
      // Fall through to free reverse geocoding
    }
  }

  return await freeReverseGeocode(lat, lng);
}

/**
 * Keyless reverse geocoding so customers always see a readable place name
 * (neighborhood, town, county) instead of raw coordinates.
 */
async function freeReverseGeocode(
  lat: number,
  lng: number
): Promise<{ address: string; placeId?: string }> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    if (res.ok) {
      const j = await res.json();
      const parts = [j?.locality, j?.city, j?.principalSubdivision, j?.countryName]
        .filter((v: string, i: number, arr: string[]) => v && arr.indexOf(v) === i);
      if (parts.length) return { address: parts.join(', ') };
    }
  } catch {
    /* ignore and fall through */
  }

  // Secondary fallback using OpenStreetMap Nominatim
  try {
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`
    );
    if (osmRes.ok) {
      const osmJson = await osmRes.json();
      const displayName = osmJson.display_name;
      if (displayName) {
        const parts = displayName.split(',').slice(0, 3).map((p: string) => p.trim());
        return { address: parts.join(', ') };
      }
    }
  } catch {
    /* ignore */
  }

  return { address: 'Your current location' };
}

export function toPickedLocation(
  gps: GpsResult,
  address: string,
  placeId?: string
): PickedLocation {
  return {
    address,
    latitude: gps.latitude,
    longitude: gps.longitude,
    accuracy: gps.accuracy,
    placeId,
    source: 'GPS',
  };
}
