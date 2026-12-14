// İstanbul kedi pasaportu: turistlerin de bildiği semtlerde kedi gördükçe pul toplanır.
// Her şey kullanıcının kendi görme kayıtlarından hesaplanır (sunucuda ek tablo yok).
// Bir kedi ya semt adıyla (ör. "Kadıköy") ya da yaklaşık konumuyla en yakın durağa sayılır.

import { distanceMeters, type LatLng } from './geo';
import { normalizeArea } from './tasks';

export type PassportStop = {
  id: string;
  name: string; // haritada ve pulda görünen ad (iki dilde aynı)
  lat: number;
  lng: number;
  aliases: string[]; // kullanıcıların yazabileceği diğer adlar (normalize edilmeden önce)
  note: { tr: string; en: string }; // kısa İstanbul bilgi notu
};

/** Pul sayılması için kedinin durak merkezine en fazla bu kadar yakın olması gerekir. */
export const STOP_RADIUS_M = 650;

export const PASSPORT_STOPS: PassportStop[] = [
  {
    id: 'sultanahmet',
    name: 'Sultanahmet',
    lat: 41.0058,
    lng: 28.9768,
    aliases: ['Ayasofya', 'Hagia Sophia', 'Fatih', 'Eminönü'],
    note: {
      tr: 'Ayasofya’nın kedisi Gli, yıllarca ziyaretçileri karşıladı ve dünyaca tanındı.',
      en: 'Gli, the cat of Hagia Sophia, greeted visitors for years and became world famous.',
    },
  },
  {
    id: 'galata',
    name: 'Galata',
    lat: 41.0256,
    lng: 28.9742,
    aliases: ['Galata Kulesi', 'Galata Tower', 'Beyoğlu', 'Şişhane'],
    note: {
      tr: 'Kulenin dibindeki dar yokuşlar, kafe sandalyelerinde uyuyan kedilerle ünlü.',
      en: 'The steep lanes below the tower are known for cats napping on café chairs.',
    },
  },
  {
    id: 'karakoy',
    name: 'Karaköy',
    lat: 41.0222,
    lng: 28.9785,
    aliases: ['Karakoy'],
    note: {
      tr: 'İskele çevresinde kediler vapuru bekleyen yolcular kadar sabırlıdır.',
      en: 'Around the ferry pier, cats are as patient as the passengers waiting for the boat.',
    },
  },
  {
    id: 'cihangir',
    name: 'Cihangir',
    lat: 41.0318,
    lng: 28.9829,
    aliases: [],
    note: {
      tr: 'Mahalle sakinleri kapı önlerine su kabı ve küçük kedi evleri koyar.',
      en: 'Residents leave water bowls and tiny cat houses on their doorsteps.',
    },
  },
  {
    id: 'balat',
    name: 'Balat',
    lat: 41.0294,
    lng: 28.9487,
    aliases: ['Fener'],
    note: {
      tr: 'Renkli evlerin merdivenleri, Haliç kıyısında kedilerin en sevdiği güneşlenme yeri.',
      en: 'The steps of the colorful houses by the Golden Horn are a favorite sunbathing spot.',
    },
  },
  {
    id: 'kadikoy',
    name: 'Kadıköy',
    lat: 40.9907,
    lng: 29.029,
    aliases: ['Kadikoy', 'Ziverbey'],
    note: {
      tr: 'Kadıköy’de kaldırıma yaslanıp oturan ünlü kedi Tombili’nin heykeli var.',
      en: 'Kadıköy has a statue of Tombili, the famous cat who used to lounge on the pavement.',
    },
  },
  {
    id: 'moda',
    name: 'Moda',
    lat: 40.9836,
    lng: 29.0257,
    aliases: [],
    note: {
      tr: 'Sahil parkında gün batımını izleyenlerin yanında mutlaka bir kedi oturur.',
      en: 'At the seaside park, a cat always joins the people watching the sunset.',
    },
  },
  {
    id: 'uskudar',
    name: 'Üsküdar',
    lat: 41.0255,
    lng: 29.0155,
    aliases: ['Uskudar', 'Kız Kulesi', 'Maiden’s Tower'],
    note: {
      tr: 'Kız Kulesi’ne bakan sahilde çay içenlerin en sadık arkadaşları kedilerdir.',
      en: 'On the shore facing the Maiden’s Tower, cats keep the tea drinkers company.',
    },
  },
  {
    id: 'ortakoy',
    name: 'Ortaköy',
    lat: 41.0473,
    lng: 29.027,
    aliases: ['Ortakoy', 'Beşiktaş'],
    note: {
      tr: 'Köprünün dibindeki meydanda kediler kumpir sırasını yakından izler.',
      en: 'In the square under the bridge, cats keep a close eye on the kumpir queue.',
    },
  },
];

const BY_NAME = new Map<string, PassportStop>();
for (const s of PASSPORT_STOPS) for (const n of [s.name, ...s.aliases]) BY_NAME.set(normalizeArea(n), s);

export function stopById(id: string): PassportStop | undefined {
  return PASSPORT_STOPS.find((s) => s.id === id);
}

/** Bir kedinin hangi pasaport durağına sayıldığı: önce semt adı, yoksa en yakın durak (yarıçap içinde). */
export function stopForCat(cat: { area: string } & LatLng): PassportStop | null {
  const byName = BY_NAME.get(normalizeArea(cat.area));
  if (byName) return byName;
  let best: PassportStop | null = null;
  let bestD = STOP_RADIUS_M;
  for (const s of PASSPORT_STOPS) {
    const d = distanceMeters(cat, s);
    if (d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

export type Stamp = { stop: PassportStop; cats: number; earnedAt: string | null };

/** Pasaport: her durak için o semtte gördüğün farklı kedi sayısı ve pulu ilk kazandığın an. */
export function passport(
  cats: ({ id: string; area: string } & LatLng)[],
  sightings: { catId: string; createdAt: string }[],
): Stamp[] {
  const stopOf = new Map<string, string>();
  for (const c of cats) {
    const s = stopForCat(c);
    if (s) stopOf.set(c.id, s.id);
  }
  const seen = new Map<string, Set<string>>();
  const first = new Map<string, string>();
  for (const s of sightings) {
    const stop = stopOf.get(s.catId);
    if (!stop) continue;
    const set = seen.get(stop) ?? new Set();
    set.add(s.catId);
    seen.set(stop, set);
    const f = first.get(stop);
    if (!f || s.createdAt < f) first.set(stop, s.createdAt);
  }
  return PASSPORT_STOPS.map((stop) => ({
    stop,
    cats: seen.get(stop.id)?.size ?? 0,
    earnedAt: first.get(stop.id) ?? null,
  }));
}
