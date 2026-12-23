// Seviye sistemi. Rakamlar başlangıç tahminidir, test edilerek ayarlanacak.
// Puan yalnızca görmekten gelir: farklı gün ve farklı yer. Yemek verme ya da yaklaşma puan getirmez.

export type SightingLike = { catId: string; createdAt: string; lat: number; lng: number };

export const BOND_DAY_THRESHOLDS = [1, 2, 4, 7, 12, 20]; // bağ seviyesi 1..6 için gereken farklı gün sayısı

export const BOND_KEYS = ['met', 'greeted', 'friend', 'closeFriend', 'family', 'legend'] as const;
export type BondKey = (typeof BOND_KEYS)[number];

/**
 * 20 kaşif seviyesi: her seviyenin başladığı toplam puan. İlk seviyeler hızlı gelir
 * (ilk gün 2-3 seviye), sonrakiler haftalar sürer. Seviye 20 en üst seviyedir.
 */
export const LEVEL_XP = [0, 40, 100, 180, 280, 400, 550, 720, 920, 1150, 1400, 1700, 2050, 2450, 2900, 3400, 3950, 4550, 5200, 6000] as const;
export const MAX_LEVEL = LEVEL_XP.length;

export type RewardKind = 'title' | 'theme' | 'accessory' | 'frame';
export type LevelReward = { level: number; kind: RewardKind; id: string };

/** Her seviyede en az bir ödül. Unvan, kart teması, kart aksesuarı ya da profil çerçevesi. */
export const LEVEL_REWARDS: LevelReward[] = [
  { level: 1, kind: 'title', id: 'kitten' },
  { level: 1, kind: 'theme', id: 'cream' },
  { level: 2, kind: 'theme', id: 'cotton' },
  { level: 3, kind: 'accessory', id: 'nazar' },
  { level: 4, kind: 'title', id: 'street' },
  { level: 4, kind: 'accessory', id: 'cap' },
  { level: 5, kind: 'theme', id: 'sea' },
  { level: 6, kind: 'accessory', id: 'tulip' },
  { level: 7, kind: 'frame', id: 'bronze' },
  { level: 8, kind: 'title', id: 'neighbour' },
  { level: 8, kind: 'accessory', id: 'sunglasses' },
  { level: 9, kind: 'theme', id: 'lilac' },
  { level: 10, kind: 'accessory', id: 'gull' },
  { level: 11, kind: 'frame', id: 'silver' },
  { level: 12, kind: 'title', id: 'detective' },
  { level: 12, kind: 'accessory', id: 'bandana' },
  { level: 13, kind: 'theme', id: 'sunset' },
  { level: 14, kind: 'accessory', id: 'coffee' },
  { level: 15, kind: 'title', id: 'sage' },
  { level: 15, kind: 'accessory', id: 'ferry' },
  { level: 16, kind: 'theme', id: 'cini' },
  { level: 17, kind: 'frame', id: 'gold' },
  { level: 18, kind: 'title', id: 'master' },
  { level: 18, kind: 'accessory', id: 'flowers' },
  { level: 19, kind: 'accessory', id: 'crown' },
  { level: 20, kind: 'title', id: 'sultan' },
  { level: 20, kind: 'theme', id: 'gold' },
];

export const rewardsAt = (level: number) => LEVEL_REWARDS.filter((r) => r.level === level);
export const unlockedRewards = (level: number, kind: RewardKind) => LEVEL_REWARDS.filter((r) => r.kind === kind && r.level <= level);
/** Sıradaki ödüllü seviye (en üst seviyedeyse null). */
export function nextReward(level: number): { level: number; rewards: LevelReward[] } | null {
  if (level >= MAX_LEVEL) return null;
  return { level: level + 1, rewards: rewardsAt(level + 1) };
}

/** Unvanlar, açıldıkları puanla (unvan ödülü veren seviyelerden türetilir). */
export const USER_TITLES = LEVEL_REWARDS.filter((r) => r.kind === 'title').map((r) => ({ minXp: LEVEL_XP[r.level - 1] as number, key: r.id, level: r.level }));

export const POINTS = {
  firstDiscovery: 25,
  newDay: 10, // kedi başına günde bir kez
  newPlace: 5, // aynı kediyi yeni bir hücrede görmek
};

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Bu kediyle karşılaşılan farklı gün sayısı (bağ seviyesi bundan hesaplanır). */
export function bondDays(sightingsForCat: Pick<SightingLike, 'createdAt'>[]): number {
  return new Set(sightingsForCat.map((s) => dayKey(s.createdAt))).size;
}

export function bondLevel(sightingsForCat: Pick<SightingLike, 'createdAt'>[]): number {
  const days = bondDays(sightingsForCat);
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
  let t = USER_TITLES[0];
  for (const u of USER_TITLES) if (xp >= u.minXp) t = u;
  return t.key;
}

/** Haritadaki "Kaşif 4" gibi sayısal seviye (1..20). */
export function userLevelNumber(xp: number): number {
  let lvl = 1;
  LEVEL_XP.forEach((min, i) => {
    if (xp >= min) lvl = i + 1;
  });
  return lvl;
}

/** Profil çerçevesi: açılmış en iyi çerçeve (yoksa null). */
export function profileFrame(level: number): string | null {
  const f = unlockedRewards(level, 'frame');
  return f.length ? f[f.length - 1].id : null;
}

/** Seviye çubuğu için: bu seviyenin başı, sonraki seviyenin puanı ve 0..1 ilerleme. */
export function levelProgress(xp: number) {
  const level = userLevelNumber(xp);
  const from = xpForLevel(level);
  if (level >= MAX_LEVEL) return { level, from, to: from, frac: 1, left: 0, max: true };
  const to = xpForLevel(level + 1);
  return { level, from, to, frac: Math.min(1, (xp - from) / (to - from)), left: to - xp, max: false };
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

/** Sayısal seviye n için gereken en düşük puan (n 1..20 arasına sıkıştırılır). */
export function xpForLevel(n: number): number {
  return LEVEL_XP[Math.min(MAX_LEVEL, Math.max(1, n)) - 1];
}
