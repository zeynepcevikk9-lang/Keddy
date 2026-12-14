// Kedi saati: bir kedinin günün hangi saatlerinde görüldüğü.
// Saatler her zaman İstanbul saatiyle hesaplanır (turistin telefonu başka saat diliminde olabilir).
// Ortak veri sunucudaki cat_hours() fonksiyonundan gelir; o yoksa kullanıcının kendi görmeleri kullanılır.

export const TZ = 'Europe/Istanbul';
export type Histogram = number[]; // 24 eleman, saat başına sayı

const hourFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: TZ });
const dayFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });

export function istanbulHour(d: Date): number {
  return Number(hourFmt.format(d)) % 24;
}

export function emptyHistogram(): Histogram {
  return Array.from({ length: 24 }, () => 0);
}

export function total(h: Histogram): number {
  return h.reduce((a, b) => a + b, 0);
}

type SightingLike = { catId: string; createdAt: string };

/**
 * Kullanıcının kendi görmelerinden saat dağılımı.
 * Aynı gün aynı saatte birden çok görme tek sayılır (sunucu da böyle sayar).
 */
export function ownHistograms(sightings: SightingLike[]): Record<string, Histogram> {
  const seen = new Set<string>();
  const out: Record<string, Histogram> = {};
  for (const s of sightings) {
    const d = new Date(s.createdAt);
    const h = istanbulHour(d);
    const key = `${s.catId}|${dayFmt.format(d)}|${h}`;
    if (seen.has(key)) continue;
    seen.add(key);
    (out[s.catId] ??= emptyHistogram())[h]++;
  }
  return out;
}

export type ClockSource = 'community' | 'mine';
export type CatClock = { hist: Histogram; source: ClockSource; count: number };

/** Ortak veri varsa onu, yoksa kendi görmelerini kullanır. */
export function clockFor(catId: string, community: Record<string, Histogram>, own: Record<string, Histogram>): CatClock | null {
  const c = community[catId];
  if (c && total(c) > 0) return { hist: c, source: 'community', count: total(c) };
  const o = own[catId];
  if (o && total(o) > 0) return { hist: o, source: 'mine', count: total(o) };
  return null;
}

/** En yoğun `size` saatlik pencere (gece yarısını aşabilir). Eşitlikte ortası en yoğun olan, sonra en erken. */
export function peakWindow(h: Histogram, size = 3): { start: number; end: number; share: number } | null {
  const sum = total(h);
  if (sum === 0) return null;
  const mid = Math.floor(size / 2);
  let best = -1;
  let bestMid = -1;
  let bestStart = 0;
  for (let s = 0; s < 24; s++) {
    let n = 0;
    for (let i = 0; i < size; i++) n += h[(s + i) % 24];
    const m = h[(s + mid) % 24];
    if (n > best || (n === best && m > bestMid)) {
      best = n;
      bestMid = m;
      bestStart = s;
    }
  }
  return { start: bestStart, end: (bestStart + size) % 24, share: best / sum };
}

export const DAYPARTS = ['morning', 'noon', 'afternoon', 'evening', 'night'] as const;
export type Daypart = (typeof DAYPARTS)[number];

/** Sabah 06–11, öğle 11–15, ikindi 15–19, akşam 19–23, gece 23–06. */
export function daypart(hour: number): Daypart {
  if (hour >= 6 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 15) return 'noon';
  if (hour >= 15 && hour < 19) return 'afternoon';
  if (hour >= 19 && hour < 23) return 'evening';
  return 'night';
}

/** En sık görüldüğü gün bölümü. */
export function favoriteDaypart(h: Histogram): Daypart | null {
  if (total(h) === 0) return null;
  const sums = new Map<Daypart, number>();
  h.forEach((n, hour) => sums.set(daypart(hour), (sums.get(daypart(hour)) ?? 0) + n));
  return [...sums.entries()].sort((a, b) => b[1] - a[1] || DAYPARTS.indexOf(a[0]) - DAYPARTS.indexOf(b[0]))[0][0];
}

/**
 * "Şimdi ortalıkta olabilir": şu anki saat ve iki yanındaki saatler görmelerin en az %30'unu tutuyorsa.
 * Tek görmeyle karar verilmez (en az 2 görme).
 */
export function likelyAround(h: Histogram, hour: number): boolean {
  const sum = total(h);
  if (sum < 2) return false;
  const near = h[(hour + 23) % 24] + h[hour] + h[(hour + 1) % 24];
  return near / sum >= 0.3;
}

export function fmtHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}
