import { distanceMeters, inIstanbul, ISTANBUL_CENTER, type LatLng } from './geo';

export type MapView = LatLng & { z: number };

/** Bundan uzak bakışta sokaklar ve kediler seçilmez: harita böyle bir görünümle açılmaz. */
export const FAR_ZOOM = 13;
/** Birlikte tek ekrana sığan kediler (15. zumda telefon genişliğinin yarısı kadar). */
const NEIGHBOUR_M = 900;

/** Aynı oturumda kalınan yer, yalnızca işe yarayacak kadar yakınsa geri açılır. */
export function usableView(v: MapView | null): MapView | null {
  return v && [v.lat, v.lng, v.z].every(Number.isFinite) && inIstanbul(v) && v.z >= FAR_ZOOM ? v : null;
}

/** Konum yokken açılış: çevresinde en çok kedi olan yer; hiç kedi yoksa Galata. Eşitlikte listedeki ilk kedi. */
export function startView(cats: LatLng[]): MapView {
  let best: LatLng[] = [];
  for (const c of cats) {
    const near = cats.filter((o) => distanceMeters(c, o) <= NEIGHBOUR_M);
    if (near.length > best.length) best = near;
  }
  if (!best.length) return { ...ISTANBUL_CENTER, z: 15 };
  const mean = (k: 'lat' | 'lng') => best.reduce((s, c) => s + c[k], 0) / best.length;
  return { lat: mean('lat'), lng: mean('lng'), z: 15 };
}
