// Günlük görevler ve mahalle koleksiyonları.
// Her şey kullanıcının kendi görme kayıtlarından hesaplanır: sunucuda ek tablo gerekmez,
// yerel modda ve Supabase'de aynı çalışır. Görevler yalnızca görmekle tamamlanır;
// yemek verme ya da kediye yaklaşma hiçbir görevde yoktur.

export type TaskSighting = { catId: string; createdAt: string; lat: number; lng: number };
export type TaskCat = { id: string; area: string };

export const TASK_IDS = ['seeOne', 'seeThree', 'meetNew', 'revisit', 'twoAreas', 'newSpot'] as const;
export type TaskId = (typeof TASK_IDS)[number];

export const TASK_TARGETS: Record<TaskId, number> = {
  seeOne: 1, // bugün bir kedi gör
  seeThree: 3, // bugün 3 farklı kedi gör
  meetNew: 1, // daha önce görmediğin bir kediyle tanış
  revisit: 1, // önceden tanıdığın bir kediyi yeniden gör
  twoAreas: 2, // iki farklı semtte kedi gör
  newSpot: 1, // tanıdığın bir kediyi yeni bir yerde gör
};

export const TASKS_PER_DAY = 3;

/** Yerel saatle gün anahtarı (ör. 2026-12-11). */
export function localDayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** O günün görevleri: herkes için aynı, her gün değişir. "seeOne" her gün vardır (kolay başlangıç). */
export function tasksForDay(day: string): TaskId[] {
  const rest = TASK_IDS.filter((id) => id !== 'seeOne');
  const picked: TaskId[] = ['seeOne'];
  let seed = hash(day);
  const pool = [...rest];
  while (picked.length < TASKS_PER_DAY && pool.length) {
    seed = hash(`${day}:${seed}`);
    picked.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return picked;
}

/** Semt adlarını karşılaştırmak için: "kadıköy ", "KADIKÖY" ve "Kadıköy" aynı semttir. */
export function normalizeArea(area: string): string {
  return area.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
}

function placeKey(s: TaskSighting) {
  return `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`;
}

/** Bir görevin o gün için ilerlemesi (0..hedef). */
export function taskProgress(id: TaskId, day: string, sightings: TaskSighting[], cats: TaskCat[]): number {
  const today = sightings.filter((s) => localDayKey(new Date(s.createdAt)) === day);
  const before = sightings.filter((s) => localDayKey(new Date(s.createdAt)) < day);
  const knownBefore = new Set(before.map((s) => s.catId));
  const todayCats = new Set(today.map((s) => s.catId));
  const target = TASK_TARGETS[id];
  let n = 0;
  switch (id) {
    case 'seeOne':
    case 'seeThree':
      n = todayCats.size;
      break;
    case 'meetNew':
      n = [...todayCats].filter((c) => !knownBefore.has(c)).length;
      break;
    case 'revisit':
      n = [...todayCats].filter((c) => knownBefore.has(c)).length;
      break;
    case 'twoAreas': {
      const areaOf = new Map(cats.map((c) => [c.id, normalizeArea(c.area)]));
      n = new Set([...todayCats].map((c) => areaOf.get(c)).filter(Boolean)).size;
      break;
    }
    case 'newSpot': {
      const oldSpots = new Set(before.map((s) => `${s.catId}|${placeKey(s)}`));
      n = today.some((s) => knownBefore.has(s.catId) && !oldSpots.has(`${s.catId}|${placeKey(s)}`)) ? 1 : 0;
      break;
    }
  }
  return Math.min(n, target);
}

export type DailyTask = { id: TaskId; progress: number; target: number; done: boolean };

export function dailyTasks(day: string, sightings: TaskSighting[], cats: TaskCat[]): DailyTask[] {
  return tasksForDay(day).map((id) => {
    const progress = taskProgress(id, day, sightings, cats);
    const target = TASK_TARGETS[id];
    return { id, progress, target, done: progress >= target };
  });
}

function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDayKey(new Date(y, m - 1, d + delta));
}

/** Mola: seri içindeki iki boş gün arasında en az bu kadar gün olmalı (haftada bir mola). */
export const REST_EVERY = 7;

/**
 * Seri: en az bir kedi görülen günlerin sayısı; haftada bir boş gün (mola) seriyi bozmaz ama sayılmaz.
 * Bugün henüz kedi görülmediyse seri dünden sayılır (kullanıcı gün içinde seriyi kaybetmiş görünmesin).
 */
export function streak(today: string, sightings: { createdAt: string }[]): number {
  const seen = new Set(sightings.map((s) => localDayKey(new Date(s.createdAt))));
  let n = 0;
  let sinceRest = REST_EVERY;
  for (let i = seen.has(today) ? 0 : 1; ; i++) {
    if (seen.has(shiftDay(today, -i))) {
      n++;
      sinceRest++;
    } else {
      if (sinceRest < REST_EVERY - 1 || !seen.has(shiftDay(today, -i - 1))) return n;
      sinceRest = 0;
    }
  }
}

// --- Mahalle koleksiyonları ---

/** Semt rozet basamakları: o semtte gördüğün farklı kedi sayısı. */
export const AREA_TIERS = [
  { key: 'bronze', need: 3 },
  { key: 'silver', need: 6 },
  { key: 'gold', need: 10 },
] as const;
export type AreaTier = (typeof AREA_TIERS)[number]['key'];

export type AreaCollection = {
  key: string; // normalize edilmiş ad
  name: string; // en sık yazılan hâli
  mine: number; // gördüğün farklı kedi
  total: number; // haritadaki bilinen kedi
  tier: AreaTier | null;
  next: { key: AreaTier; need: number } | null;
  rewardUnlocked: boolean; // en üst basamak: gerçek dünya ödülü (şimdilik yer tutucu)
};

export function areaCollections(cats: TaskCat[], seenCatIds: Set<string>): AreaCollection[] {
  const groups = new Map<string, { names: Map<string, number>; total: number; mine: number }>();
  for (const c of cats) {
    const key = normalizeArea(c.area);
    if (!key) continue;
    const g = groups.get(key) ?? { names: new Map(), total: 0, mine: 0 };
    const nm = c.area.trim();
    g.names.set(nm, (g.names.get(nm) ?? 0) + 1);
    g.total++;
    if (seenCatIds.has(c.id)) g.mine++;
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => {
      const name = [...g.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
      let tier: AreaTier | null = null;
      for (const t of AREA_TIERS) if (g.mine >= t.need) tier = t.key;
      const next = AREA_TIERS.find((t) => g.mine < t.need) ?? null;
      return {
        key,
        name,
        mine: g.mine,
        total: g.total,
        tier,
        next: next ? { key: next.key, need: next.need } : null,
        rewardUnlocked: tier === 'gold',
      };
    })
    .sort((a, b) => b.mine - a.mine || b.total - a.total);
}
