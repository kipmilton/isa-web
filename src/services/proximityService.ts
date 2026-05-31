// Lightweight haversine helpers for proximity sorting.
// Used by shop listing and AskMyPlug to prefer nearby vendors.

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function sortByProximity<T>(
  items: T[],
  origin: GeoPoint | null | undefined,
  getPoint: (item: T) => GeoPoint | null | undefined,
): T[] {
  if (!origin) return items;
  return [...items].sort((a, b) => {
    const pa = getPoint(a);
    const pb = getPoint(b);
    if (!pa && !pb) return 0;
    if (!pa) return 1;
    if (!pb) return -1;
    return haversineKm(origin, pa) - haversineKm(origin, pb);
  });
}
