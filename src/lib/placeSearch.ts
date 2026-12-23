// Harita araması: önce uygulamanın kendi verisi (ilçeler, semtler, fotoğraf köşeleri, rota durakları, kediler),
// sonra İstanbul sınırları içinde açık bir adres araması (Photon, OpenStreetMap verisi; anahtar gerekmez).
// Çevrimdışıyken ya da dış arama yanıt vermezse yerel sonuçlar yine çalışır.

import { HOODS, ROUTES } from '../data/guide';
import { DISTRICTS } from '../data/istanbulDistricts';
import { insideIstanbul } from '../data/istanbulBorder';
import { PHOTO_SPOTS } from '../data/photoSpots';
import type { LatLng } from './geo';
import { stopById } from './passport';

export type SearchKind = 'district' | 'hood' | 'spot' | 'stop' | 'cat' | 'place' | 'street';
export type SearchResult = LatLng & {
  id: string;
  kind: SearchKind;
  label: string;
  sub?: string;
  /** Sonuca gidilince haritanın zumu */
  zoom: number;
  catId?: string;
};

/** Türkçe harfleri sadeleştirir: "Üsküdar" ve "uskudar" aynı aranır. */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function score(hay: string, q: string): number {
  const h = fold(hay);
  if (!q) return 0;
  if (h === q) return 4;
  if (h.startsWith(q)) return 3;
  if (h.split(/[\s\-/(),.]+/).some((w) => w.startsWith(q))) return 2;
  return h.includes(q) ? 1 : 0;
}

type Entry = Omit<SearchResult, 'id'> & { id: string; terms: string[]; weight: number };

let staticIndex: Entry[] | null = null;
function buildStatic(lang: 'tr' | 'en'): Entry[] {
  const list: Entry[] = [];
  for (const d of DISTRICTS) {
    const [lat, lng] = d.anchors[0];
    list.push({ id: `d-${d.id}`, kind: 'district', label: d.name, lat, lng, zoom: 13, terms: [d.name], weight: 3 });
  }
  for (const h of HOODS) {
    // semtin merkezi: aynı kimlikli pasaport durağı (yoksa semtin ilk rotasının ilk durağı)
    const p = stopById(h.id) ?? ROUTES.find((x) => x.hood === h.id)?.stops[0];
    if (!p) continue;
    list.push({ id: `h-${h.id}`, kind: 'hood', label: h.name, sub: h.tagline[lang], lat: p.lat, lng: p.lng, zoom: 16, terms: [h.name], weight: 4 });
  }
  for (const s of PHOTO_SPOTS) {
    list.push({ id: `s-${s.id}`, kind: 'spot', label: s.name[lang], lat: s.lat, lng: s.lng, zoom: 17, terms: [s.name.tr, s.name.en], weight: 2 });
  }
  const seen = new Set<string>();
  for (const r of ROUTES) {
    for (const st of r.stops) {
      const k = fold(st.name);
      if (seen.has(k)) continue;
      seen.add(k);
      list.push({ id: `r-${r.id}-${k}`, kind: 'stop', label: st.name, sub: r.title[lang], lat: st.lat, lng: st.lng, zoom: 17, terms: [st.name], weight: 1 });
    }
  }
  return list;
}

let indexLang: 'tr' | 'en' | null = null;
function index(lang: 'tr' | 'en'): Entry[] {
  if (!staticIndex || indexLang !== lang) {
    staticIndex = buildStatic(lang);
    indexLang = lang;
  }
  return staticIndex;
}

/** Uygulamanın kendi verisinde arama (anında, ağsız). */
export function searchLocal(
  query: string,
  lang: 'tr' | 'en',
  cats: { id: string; name: string; area: string; lat: number; lng: number }[] = [],
  limit = 8,
): SearchResult[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const scored: { r: SearchResult; s: number }[] = [];
  for (const e of index(lang)) {
    const s = Math.max(...e.terms.map((t) => score(t, q)));
    if (s > 0) {
      const { terms: _t, weight, ...r } = e;
      scored.push({ r, s: s * 10 + weight });
    }
  }
  for (const c of cats) {
    if (!c.name) continue;
    const s = score(c.name, q);
    if (s > 0) scored.push({ r: { id: `c-${c.id}`, kind: 'cat', catId: c.id, label: c.name, sub: c.area, lat: c.lat, lng: c.lng, zoom: 16 }, s: s * 10 + 5 });
  }
  scored.sort((a, b) => b.s - a.s || a.r.label.localeCompare(b.r.label, 'tr'));
  const out: SearchResult[] = [];
  const labels = new Set<string>();
  for (const { r } of scored) {
    const k = `${r.kind === 'cat' ? r.id : ''}${fold(r.label)}`;
    if (labels.has(k)) continue;
    labels.add(k);
    out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

/** Haritada yüklü karolardaki adlardan arama (ağ gerekmez; dış arama yanıt vermezse de sokak/yer bulunur). */
export function searchTiles(query: string, features: { name: string; kind: 'place' | 'poi' | 'street'; lat: number; lng: number }[], limit = 6): SearchResult[] {
  const q = fold(query);
  if (q.length < 3) return [];
  const best = new Map<string, { r: SearchResult; s: number }>();
  for (const f of features) {
    if ((f.kind === 'poi' && isWorship(f.name)) || !insideIstanbul(f)) continue;
    const base = score(f.name, q);
    if (!base) continue;
    // mahalle ve caddeler dükkân/işletme adlarından önce gelir
    const sc = base * 10 + (f.kind === 'poi' ? 0 : 3);
    const key = fold(f.name);
    if ((best.get(key)?.s ?? 0) >= sc) continue;
    best.set(key, { r: { id: `t-${f.kind}-${key}`, kind: f.kind === 'street' ? 'street' : 'place', label: f.name, lat: f.lat, lng: f.lng, zoom: f.kind === 'place' ? 16 : 17 }, s: sc });
  }
  return [...best.values()].sort((a, b) => b.s - a.s || a.r.label.localeCompare(b.r.label, 'tr')).slice(0, limit).map((x) => x.r);
}

/** Uygulamanın görsel kuralı: ibadet yerleri haritada ve aramada gösterilmez. */
function isWorship(name: string, osmValue?: string) {
  return osmValue === 'place_of_worship' || /\b(cami|camii|camisi|mescidi?|kilisesi|sinagogu)\b/i.test(fold(name));
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: { osm_id?: number; osm_key?: string; osm_value?: string; type?: string; name?: string; street?: string; housenumber?: string; district?: string; locality?: string; city?: string; county?: string };
};

const BBOX = '28.2,40.75,29.9,41.4';

/** İstanbul içinde sokak, cadde, mahalle ve yer araması (OpenStreetMap / Photon). */
export async function searchOnline(query: string, lang: 'tr' | 'en', signal?: AbortSignal): Promise<SearchResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=15&bbox=${BBOX}${lang === 'en' ? '&lang=en' : ''}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const out: SearchResult[] = [];
  for (const f of data.features ?? []) {
    const p = f.properties;
    const [lng, lat] = f.geometry.coordinates;
    const label = p.name ?? (p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : '');
    if (!label || isWorship(label, p.osm_value) || !insideIstanbul({ lat, lng })) continue;
    const area = [p.locality ?? p.district, p.county].filter((x, i, a) => x && a.indexOf(x) === i && x !== label).join(', ');
    const big = p.type === 'district' || p.type === 'city' || p.osm_value === 'suburb';
    out.push({ id: `o-${p.osm_key}-${p.osm_id}-${out.length}`, kind: p.osm_key === 'highway' ? 'street' : 'place', label, sub: area || undefined, lat, lng, zoom: big ? 15 : 17 });
  }
  return out;
}

/** Yerel ve çevrimiçi sonuçları birleştirir: aynı ada sahip ve birbirine yakın sonuçlar tek görünür. */
export function mergeResults(local: SearchResult[], online: SearchResult[], limit = 10): SearchResult[] {
  const out = [...local];
  for (const r of online) {
    const dup = out.some((o) => fold(o.label) === fold(r.label) && Math.abs(o.lat - r.lat) < 0.01 && Math.abs(o.lng - r.lng) < 0.013);
    if (!dup) out.push(r);
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
