// Yol tarifi: kedinin koordinatı ya da adresi harita uygulamasına GÖNDERİLMEZ (Google/Apple koordinatı
// açık adrese çevirip gösteriyor). Onun yerine en yakın bilinen yer (meydan, iskele, park…) ya da ilçe adı gider.
// iPhone/iPad'de Apple Haritalar, diğer cihazlarda Google Haritalar açılır.
import { ROUTES } from '../data/guide';
import { districtFor } from '../data/istanbulDistricts';
import { PHOTO_SPOTS } from '../data/photoSpots';
import { distanceMeters, type LatLng } from './geo';
import { PASSPORT_STOPS } from './passport';
import { areaIsAddress } from './textFilter';

/** Bilinen yer bundan uzaksa yol tarifi ilçeye verilir. */
export const PLACE_RADIUS_M = 1000;

let places: (LatLng & { name: string })[] | null = null;
function knownPlaces() {
  places ??= [
    ...PASSPORT_STOPS.map(({ name, lat, lng }) => ({ name, lat, lng })),
    ...PHOTO_SPOTS.map((s) => ({ name: s.name.tr, lat: s.lat, lng: s.lng })),
    ...ROUTES.flatMap((r) => r.stops.map(({ name, lat, lng }) => ({ name, lat, lng }))),
  ].filter((p) => !areaIsAddress(p.name));
  return places;
}

export type Place = { name: string; query: string };

/** Kedinin çevresindeki bilinen yer: ekranda `name`, harita aramasında `query`. extra: haritadaki mahalle adları. */
export function nearbyPlace(cat: LatLng, extra: (LatLng & { name: string })[] = []): Place {
  const district = districtFor(cat).name;
  let best = '';
  let bestD = PLACE_RADIUS_M;
  for (const p of [...knownPlaces(), ...extra.filter((x) => !areaIsAddress(x.name))]) {
    const d = distanceMeters(cat, p);
    if (d < bestD) {
      best = p.name;
      bestD = d;
    }
  }
  const name = best || district;
  return { name, query: [...new Set([name, district, 'İstanbul'])].join(', ') };
}

export function isApplePlatform(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints) {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
}

export function directionsUrl(place: Place, apple = isApplePlatform()): string {
  const dest = encodeURIComponent(place.query);
  return apple
    ? `https://maps.apple.com/?daddr=${dest}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
}
