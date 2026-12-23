// Keddy özeti ("Wrapped"): bir dönemin kedi istatistikleri.
// Her şey kullanıcının kendi görmelerinden cihazda hesaplanır; sunucuya ek sorgu gerekmez.
import { type Daypart, emptyHistogram, favoriteDaypart, type Histogram, istanbulHour, peakWindow } from './catClock';
import { passport } from './passport';
import { localDayKey, normalizeArea } from './tasks';

export type PeriodKind = 'week' | 'month' | 'lastMonth' | 'year';
export type Period = { kind: PeriodKind; start: Date; end: Date; year: number; month: number | null };

/** Dönem sınırları (yerel saat; bitiş hariç). */
export function periodFor(kind: PeriodKind, now: Date): Period {
  const y = now.getFullYear();
  const m = now.getMonth();
  // Son yedi gün (bugün dahil): haftanın hangi günü bakılırsa bakılsın dolu bir hafta görünür.
  if (kind === 'week') {
    const d = now.getDate();
    return { kind, start: new Date(y, m, d - 6), end: new Date(y, m, d + 1), year: y, month: null };
  }
  if (kind === 'year') return { kind, start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1), year: y, month: null };
  const mm = kind === 'month' ? m : m - 1;
  const start = new Date(y, mm, 1);
  return { kind, start, end: new Date(y, mm + 1, 1), year: start.getFullYear(), month: start.getMonth() };
}

/** Ayın ilk haftasında, geçen ay kedi görülmüşse varsayılan dönem geçen aydır. */
export function defaultPeriod(now: Date, hasLastMonth: boolean): PeriodKind {
  return now.getDate() <= 7 && hasLastMonth ? 'lastMonth' : 'month';
}

type S = { catId: string; createdAt: string; lat: number; lng: number };
type C = { id: string; name: string; area: string; lat: number; lng: number; firstDiscovererId: string | null; createdAt: string; photoPath: string | null };

export type Wrapped = {
  sightings: number;
  cats: number;
  newCats: number; // bu dönemde ilk kez tanıştığın kediler
  named: number; // ilk keşfeden olarak ad verdiklerin
  areas: number;
  activeDays: number;
  longestRun: number; // art arda kedi görülen en uzun gün serisi
  topCat: { id: string; name: string; photoPath: string | null; count: number; days: number } | null;
  topArea: { name: string; cats: number } | null;
  bestDay: { day: string; cats: number } | null;
  hours: Histogram;
  persona: Daypart | null;
  peak: { start: number; end: number } | null;
  stamps: number; // bu dönemde basılan pasaport pulları
  firstAt: string | null;
};

export function inPeriod(iso: string, p: Period): boolean {
  const t = new Date(iso).getTime();
  return t >= p.start.getTime() && t < p.end.getTime();
}

function shift(day: string, delta: number) {
  const [y, m, d] = day.split('-').map(Number);
  return localDayKey(new Date(y, m - 1, d + delta));
}

export function computeWrapped(all: S[], cats: C[], userId: string, p: Period, nicknames: Record<string, string> = {}): Wrapped {
  const list = all.filter((s) => inPeriod(s.createdAt, p)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const catById = new Map(cats.map((c) => [c.id, c]));
  const before = new Set(all.filter((s) => new Date(s.createdAt) < p.start).map((s) => s.catId));

  const perCat = new Map<string, { count: number; days: Set<string> }>();
  const perDay = new Map<string, Set<string>>();
  const perArea = new Map<string, { name: string; cats: Set<string> }>();
  const hours = emptyHistogram();
  const hourKeys = new Set<string>();
  for (const s of list) {
    const day = localDayKey(new Date(s.createdAt));
    const pc = perCat.get(s.catId) ?? { count: 0, days: new Set() };
    pc.count++;
    pc.days.add(day);
    perCat.set(s.catId, pc);
    (perDay.get(day) ?? perDay.set(day, new Set()).get(day)!).add(s.catId);
    const area = catById.get(s.catId)?.area ?? '';
    const key = normalizeArea(area);
    if (key) {
      const a = perArea.get(key) ?? { name: area.trim(), cats: new Set() };
      a.cats.add(s.catId);
      perArea.set(key, a);
    }
    const h = istanbulHour(new Date(s.createdAt));
    const hk = `${s.catId}|${day}|${h}`;
    if (!hourKeys.has(hk)) {
      hourKeys.add(hk);
      hours[h]++;
    }
  }

  let topCat: Wrapped['topCat'] = null;
  for (const [id, v] of perCat) {
    if (!topCat || v.days.size > topCat.days || (v.days.size === topCat.days && v.count > topCat.count)) {
      const c = catById.get(id);
      topCat = { id, name: nicknames[id] || c?.name || '—', photoPath: c?.photoPath ?? null, count: v.count, days: v.days.size };
    }
  }
  let topArea: Wrapped['topArea'] = null;
  for (const a of perArea.values()) if (!topArea || a.cats.size > topArea.cats) topArea = { name: a.name, cats: a.cats.size };
  let bestDay: Wrapped['bestDay'] = null;
  for (const [day, set] of perDay) if (!bestDay || set.size > bestDay.cats) bestDay = { day, cats: set.size };

  const days = [...perDay.keys()].sort();
  let longestRun = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && shift(days[i - 1], 1) === d ? run + 1 : 1;
    longestRun = Math.max(longestRun, run);
  });

  const stampsBefore = passport(cats, all.filter((s) => new Date(s.createdAt) < p.start)).filter((s) => s.cats > 0).length;
  const stampsAfter = passport(cats, all.filter((s) => new Date(s.createdAt) < p.end)).filter((s) => s.cats > 0).length;
  const peak = peakWindow(hours);

  return {
    sightings: list.length,
    cats: perCat.size,
    newCats: [...perCat.keys()].filter((id) => !before.has(id)).length,
    named: cats.filter((c) => c.firstDiscovererId === userId && inPeriod(c.createdAt, p)).length,
    areas: perArea.size,
    activeDays: perDay.size,
    longestRun,
    topCat,
    topArea,
    bestDay,
    hours,
    persona: favoriteDaypart(hours),
    peak: peak ? { start: peak.start, end: peak.end } : null,
    stamps: stampsAfter - stampsBefore,
    firstAt: list[0]?.createdAt ?? null,
  };
}

/** Aylık özet hatırlatması: ayın ilk 7 günü, geçen ay en az bir kedi görülmüşse, ay başına bir kez. */
export function monthlyRecapDue(now: Date, lastMonthSightings: number, lastShownMonth: string | null): boolean {
  if (now.getDate() > 7 || lastMonthSightings === 0) return false;
  const key = `${now.getFullYear()}-${now.getMonth()}`;
  return lastShownMonth !== key;
}
export function monthKey(now: Date) {
  return `${now.getFullYear()}-${now.getMonth()}`;
}
