// Seviye sistemi. Rakamlar başlangıç tahminidir, test edilerek ayarlanacak.
// Puan yalnızca görmekten gelir: farklı gün ve farklı yer. Yemek verme ya da yaklaşma puan getirmez.

export type SightingLike = { catId: string; createdAt: string; lat: number; lng: number };

export const BOND_DAY_THRESHOLDS = [1, 2, 4, 7, 12, 20]; // bağ seviyesi 1..6 için gereken farklı gün sayısı

export const BOND_KEYS = ['met', 'greeted', 'friend', 'closeFriend', 'family', 'legend'] as const;
export type BondKey = (typeof BOND_KEYS)[number];

export const USER_TITLES = [
  { minXp: 0, key: 'explorer' },
  { minXp: 300, key: 'detective' },
  { minXp: 1500, key: 'legend' },
] as const;

export const POINTS = {
  firstDiscovery: 25,
  newDay: 10, // kedi başına günde bir kez
  newPlace: 5, // aynı kediyi yeni bir hücrede görmek
};

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function bondLevel(sightingsForCat: SightingLike[]): number {
  const days = new Set(sightingsForCat.map((s) => dayKey(s.createdAt))).size;
  let level = 0;
  BOND_DAY_THRESHOLDS.forEach((t, i) => {
    if (days >= t) level = i + 1;
  });
  return level;
}

/** Bir sonraki bağ seviyesine ilerleme (0..1). */
export function bondProgress(sightingsForCat: SightingLike[]): number {
  const days = new Set(sightingsForCat.map((s) => dayKey(s.createdAt))).size;
  const lvl = bondLevel(sightingsForCat);
  if (lvl >= BOND_DAY_THRESHOLDS.length) return 1;
  const prev = lvl === 0 ? 0 : BOND_DAY_THRESHOLDS[lvl - 1];
  const next = BOND_DAY_THRESHOLDS[lvl];
  return (days - prev) / (next - prev);
}

export function totalXp(sightings: SightingLike[], discoveredCatIds: Set<string>): number {
  const seenDay = new Set<string>();
  const seenPlace = new Set<string>();
  let xp = discoveredCatIds.size * POINTS.firstDiscovery;
  const sorted = [...sightings].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const s of sorted) {
    const dk = `${s.catId}|${dayKey(s.createdAt)}`;
    if (!seenDay.has(dk)) {
      seenDay.add(dk);
      xp += POINTS.newDay;
    }
    const pk = `${s.catId}|${s.lat.toFixed(5)},${s.lng.toFixed(5)}`;
    if (!seenPlace.has(pk)) {
      // ilk görme yeri sayılmaz; yalnızca sonraki farklı yerler
      const firstForCat = ![...seenPlace].some((k) => k.startsWith(`${s.catId}|`));
      seenPlace.add(pk);
      if (!firstForCat) xp += POINTS.newPlace;
    }
  }
  return xp;
}

export function userTitle(xp: number) {
  let t: (typeof USER_TITLES)[number] = USER_TITLES[0];
  for (const u of USER_TITLES) if (xp >= u.minXp) t = u;
  return t.key;
}

/** Haritadaki "Kaşif 4" gibi sayısal seviye. */
export function userLevelNumber(xp: number): number {
  return Math.floor(Math.sqrt(xp / 20)) + 1;
}

/** Bağ seviyesine göre açılan şeyler (yalnızca dijital kartta). */
export function unlocksFor(level: number) {
  return {
    nickname: level >= 2,
    hat: level >= 3,
    scarf: level >= 4,
    istanbulItems: level >= 5,
    goldFrame: level >= 6,
  };
}

/** Sayısal seviye n için gereken en düşük puan. */
export function xpForLevel(n: number): number {
  return 20 * (n - 1) ** 2;
}
