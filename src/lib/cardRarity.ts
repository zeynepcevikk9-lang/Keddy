// Koleksiyon kartlarının nadirliği ve numarası.
//
// Nadirlik semtten gelir: bir semtte ne kadar çok farklı kedi görürsen o semtteki bütün kartların yükselir.
// Basamaklar semt rozetiyle aynıdır (tasks.ts AREA_TIERS). Aynı kediyi tekrar görmek sayıyı artırmaz.
// Şapka ve diğer süsler bundan ayrıdır: kediyle bağdan ve kaşif seviyesinden açılır (accessories.ts).
//
//   Sokak   (1–2 kedi)              krem kâğıt, ince çerçeve
//   Mahalle (3 kedi, bronz rozet)   bronz yaldız çerçeve, hafif parıltı
//   Nadir   (6 kedi, gümüş rozet)   gümüş yaldız çerçeve, fotoğrafta ışık geçişi
//   Efsane  (10 kedi, altın rozet)  altın çerçeve, holografik yüzey; en az iki ayrı gün ister
//
// "İlk baskı": kediyi ilk keşfeden (adını koyan) sensen kartında yaldız mühür olur.
import { bondLevel } from './levels';
import { AREA_TIERS, localDayKey, normalizeArea } from './tasks';

export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Her nadirlik için o semtte görülmesi gereken farklı kedi sayısı. */
export const RARITY_CATS: Record<Rarity, number> = { common: 0, uncommon: AREA_TIERS[0].need, rare: AREA_TIERS[1].need, legendary: AREA_TIERS[2].need };
/** Efsane bir günde toplanamaz. */
export const LEGENDARY_DAYS = 2;

/** Nadirlik sırası (1..4): kartın köşesindeki taş sayısı. */
export const rarityRank = (r: Rarity) => RARITIES.indexOf(r) + 1;
const higher = (a: Rarity, b: Rarity) => (rarityRank(a) >= rarityRank(b) ? a : b);

type Seen = { catId: string; createdAt: string };
type CatArea = { id: string; area: string };

/** Bir semtteki ilerlemen: görülen farklı kedi ve farklı gün sayısı. */
export type HoodSeen = { cats: number; days: number };

export function hoodRarity({ cats, days }: HoodSeen): Rarity {
  if (cats >= RARITY_CATS.legendary && days >= LEGENDARY_DAYS) return 'legendary';
  if (cats >= RARITY_CATS.rare) return 'rare';
  if (cats >= RARITY_CATS.uncommon) return 'uncommon';
  return 'common';
}

/** Semt anahtarı (normalizeArea) → ilerleme. Semti yazılmamış kediler hiçbir semte sayılmaz. */
export function hoodsSeen(cats: CatArea[], sightings: Seen[]): Map<string, HoodSeen> {
  const areaOf = new Map(cats.map((c) => [c.id, normalizeArea(c.area ?? '')]));
  const groups = new Map<string, { cats: Set<string>; days: Set<string> }>();
  for (const s of sightings) {
    const key = areaOf.get(s.catId);
    if (!key) continue;
    const g = groups.get(key) ?? { cats: new Set<string>(), days: new Set<string>() };
    g.cats.add(s.catId);
    g.days.add(localDayKey(new Date(s.createdAt)));
    groups.set(key, g);
  }
  return new Map([...groups].map(([k, g]) => [k, { cats: g.cats.size, days: g.days.size }]));
}

/** Eski kuralın (aynı kediyi farklı günlerde görmek) bitişi: İstanbul saatiyle 1 Ocak 2027. */
export const BOND_RULE_UNTIL = '2026-12-31T21:00:00.000Z';

/** Eski kuralla yükselmiş kart geri düşmesin: geçişten önceki görmelerin bağından gelen nadirlik. */
function oldRarity(mine: Seen[]): Rarity {
  const until = Date.parse(BOND_RULE_UNTIL);
  const bond = bondLevel(mine.filter((s) => Date.parse(s.createdAt) < until));
  return bond >= 6 ? 'legendary' : bond >= 5 ? 'rare' : bond >= 3 ? 'uncommon' : 'common';
}

/** Bir kartın nadirliği. `mine`: yalnızca bu kedinin görmeleri. Tanışılmamış kedinin kartı Sokak'tır. */
export function cardRarity(hood: HoodSeen | undefined, mine: Seen[]): Rarity {
  if (mine.length === 0) return 'common';
  return higher(hood ? hoodRarity(hood) : 'common', oldRarity(mine));
}

/** Bir üst nadirlik ve o semtte gereken kedi sayısı; en üstteyse null. `anotherDay`: kedi sayısı tamam, bir gün daha gerekiyor. */
export function nextRarity(cur: Rarity, hood: HoodSeen): { rarity: Rarity; have: number; need: number; anotherDay: boolean } | null {
  const next = RARITIES[RARITIES.indexOf(cur) + 1];
  if (!next) return null;
  const need = RARITY_CATS[next];
  return { rarity: next, have: Math.min(hood.cats, need), need, anotherDay: hood.cats >= need };
}

/** Son görme, kedinin semtindeki kartları yükselttiyse yeni nadirlik; değilse null. */
export function hoodRaised(cats: CatArea[], sightings: Seen[], catId: string): Rarity | null {
  const area = normalizeArea(cats.find((c) => c.id === catId)?.area ?? '');
  const last = sightings.filter((s) => s.catId === catId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!area || !last) return null;
  const at = (list: Seen[]) => hoodRarity(hoodsSeen(cats, list).get(area) ?? { cats: 0, days: 0 });
  const now = at(sightings);
  return rarityRank(now) > rarityRank(at(sightings.filter((s) => s !== last))) ? now : null;
}

/**
 * Kart numaraları: kediyle ilk karşılaşma sırası (ilk tanıştığın kedi No. 001).
 * Aynı anda tanışılanlar kimliğe göre sıralanır ki numara her açılışta aynı kalsın.
 */
export function cardNumbers(sightings: { catId: string; createdAt: string }[]): Map<string, number> {
  const first = new Map<string, string>();
  for (const s of sightings) {
    const cur = first.get(s.catId);
    if (!cur || s.createdAt < cur) first.set(s.catId, s.createdAt);
  }
  const order = [...first.entries()].sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  return new Map(order.map(([id], i) => [id, i + 1]));
}

/** Koleksiyon numarası. 0 = kart henüz koleksiyonda değil (tanışılmamış kedi): numara yerine çizgi. */
export const fmtCardNo = (n: number) => (n > 0 ? String(n).padStart(3, '0') : '—');
