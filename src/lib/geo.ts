// Konum gizliliği: kedinin tam noktası hiçbir yerde saklanmaz.
// Koordinatlar ~150 m'lik bir ızgaranın hücre merkezine yuvarlanır (sunucu da aynısını yapar).
export const LAT_STEP = 0.00135; // ~150 m
export const LNG_STEP = 0.0018; // ~150 m (İstanbul enleminde, ~41°)

export type LatLng = { lat: number; lng: number };

export function snapToCell(p: LatLng): LatLng {
  const lat = (Math.floor(p.lat / LAT_STEP) + 0.5) * LAT_STEP;
  const lng = (Math.floor(p.lng / LNG_STEP) + 0.5) * LNG_STEP;
  return { lat: round6(lat), lng: round6(lng) };
}

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Aynı kedi adaylarını bulurken kullanılan yarıçap (yaklaşık alan + kedinin gezinmesi). */
export const MATCH_RADIUS_M = 350;

export const ISTANBUL_CENTER: LatLng = { lat: 41.0256, lng: 28.9744 }; // Galata çevresi

export function getCurrentPosition(timeoutMs = 15000): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('no-geolocation'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 },
    );
  });
}
