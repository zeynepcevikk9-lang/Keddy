// Yardım ekranındaki "yakındaki veterinerler".
// Liste uygulamanın içindedir (data/vets.ts): konum izni, internet ya da başka bir uygulama gerekmeden sonuç çıkar.
// Harita bağlantıları konumu GÖNDERMEZ; yalnızca klinik ve ilçe adıyla arar. Belgelenmiş adres biçimi
// (`?api=1&query=`) kullanılır: eski `/search/…/@enlem,boylam` biçimi belgelenmemiştir.
import { type District, districtFor } from '../data/istanbulDistricts';
import type { Vet } from '../data/vets';
import { isApplePlatform } from './directions';
import { distanceMeters, type LatLng } from './geo';

export type NearVet = Vet & { m: number; district: string };

/** En yakın `count` klinik; aralarında 7/24 açık yoksa sona en yakın 7/24 klinik eklenir (gece işe yarasın). */
export function nearestVets(at: LatLng, vets: Vet[], count = 4): NearVet[] {
  const all = vets
    .map((v) => ({ ...v, m: distanceMeters(at, v), district: districtFor(v).name }))
    .sort((a, b) => a.m - b.m);
  const near = all.slice(0, count);
  const always = near.some((v) => v.always) ? undefined : all.find((v) => v.always);
  return always ? [...near, always] : near;
}

/** İlçenin merkezi: konum yokken liste buraya göre sıralanır. */
export function districtCenter(d: District): LatLng {
  const [lat, lng] = d.anchors[0];
  return { lat, lng };
}

function mapSearch(query: string, apple: boolean): string {
  const q = encodeURIComponent(query);
  return apple ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/** Tek bir kliniğin harita sayfası (telefon, çalışma saati ve yol tarifi orada). */
export function vetUrl(v: Pick<NearVet, 'name' | 'district'>, apple = isApplePlatform()): string {
  const name = /vet/i.test(v.name) ? v.name : `${v.name} veteriner`;
  return mapSearch(`${name}, ${v.district}, İstanbul`, apple);
}

/** İlçedeki bütün veterinerler. */
export function vetsUrl(district: string, apple = isApplePlatform()): string {
  return mapSearch(`veteriner ${district} İstanbul`, apple);
}
