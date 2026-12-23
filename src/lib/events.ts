// Hafta sonu ve özel gün görevleri (aynı anda en çok bir tane) ve haftanın semti. Günlük görevler gibi yalnızca
// kullanıcının kendi görmelerinden hesaplanır; ödülü puan değil, hatıra puludur.
import { districtById } from '../data/istanbulDistricts';
import { istanbulHour } from './catClock';
import type { LatLng } from './geo';
import { PASSPORT_STOPS, stopById, stopForCat } from './passport';
import { localDayKey, normalizeArea, type TaskCat } from './tasks';

export type EventSighting = { catId: string; createdAt: string; district: string | null };
export type EventCat = TaskCat & LatLng;
export type EventTheme = 'hood' | 'weekend' | 'newyear' | 'catday' | 'tulip' | 'intlcatday' | 'animals';
export type QuestKind = 'cats' | 'newCats' | 'areas' | 'sides' | 'early' | 'hood';

export type KeddyEvent = {
  key: string; // ör. "weekend:2026-12-26"
  theme: EventTheme;
  quest: QuestKind;
  target: number;
  from: string; // ilk gün (2026-12-26)
  to: string; // son gün, dahil
  stop?: string; // haftanın semti: pasaport durağı
};

type Special = { theme: EventTheme; from: [number, number]; to: [number, number]; quest: QuestKind; target: number };
/** [ay, gün] aralıkları, iki uç dahil. Yılbaşı yılı aşar. */
const SPECIALS: Special[] = [
  { theme: 'newyear', from: [12, 24], to: [1, 2], quest: 'cats', target: 3 },
  { theme: 'catday', from: [2, 17], to: [2, 17], quest: 'cats', target: 1 },
  { theme: 'tulip', from: [4, 1], to: [4, 30], quest: 'cats', target: 5 },
  { theme: 'intlcatday', from: [8, 8], to: [8, 8], quest: 'cats', target: 1 },
  { theme: 'animals', from: [10, 4], to: [10, 4], quest: 'cats', target: 1 },
];

/** Hafta sonları sırayla değişir. */
const WEEKEND: { quest: QuestKind; target: number }[] = [
  { quest: 'areas', target: 2 },
  { quest: 'early', target: 1 },
  { quest: 'sides', target: 2 },
  { quest: 'newCats', target: 2 },
  { quest: 'cats', target: 4 },
];

const parse = (day: string) => day.split('-').map(Number) as [number, number, number];
const shift = (day: string, n: number) => {
  const [y, m, d] = parse(day);
  return localDayKey(new Date(y, m - 1, d + n));
};
const key = (y: number, [m, d]: [number, number]) => localDayKey(new Date(y, m - 1, d));

/** O günün özel görevi: önce özel günler, yoksa cumartesi–pazar görevi, hafta içi yok. */
export function eventForDay(day: string): KeddyEvent | null {
  const [y, m, d] = parse(day);
  for (const s of SPECIALS) {
    const wraps = s.to[0] < s.from[0];
    const startYear = wraps && m <= s.to[0] ? y - 1 : y;
    const from = key(startYear, s.from);
    const to = key(wraps ? startYear + 1 : startYear, s.to);
    if (day >= from && day <= to) return { key: `${s.theme}:${from}`, theme: s.theme, quest: s.quest, target: s.target, from, to };
  }
  const wd = new Date(y, m - 1, d).getDay();
  if (wd !== 0 && wd !== 6) return null;
  const from = wd === 6 ? day : shift(day, -1);
  return { key: `weekend:${from}`, theme: 'weekend', ...WEEKEND[weekNo(from) % WEEKEND.length], from, to: shift(from, 1) };
}

const weekNo = (day: string) => {
  const [y, m, d] = parse(day);
  return Math.round(Date.UTC(y, m - 1, d) / (7 * 86400_000));
};

/** Haftanın semti: herkese aynı, pazartesi değişir, pasaport duraklarını sırayla gezer. */
export function hoodForDay(day: string): KeddyEvent {
  const [y, m, d] = parse(day);
  const from = shift(day, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  const stop = PASSPORT_STOPS[weekNo(from) % PASSPORT_STOPS.length];
  return { key: `hood:${from}`, theme: 'hood', quest: 'hood', target: 2, from, to: shift(from, 6), stop: stop.id };
}

/** Kaç gün kaldı (bugün dahil). */
export function daysLeft(e: KeddyEvent, day: string): number {
  const [y, m, d] = parse(day);
  const [ty, tm, td] = parse(e.to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400_000) + 1;
}

export function eventProgress(e: KeddyEvent, sightings: EventSighting[], cats: EventCat[]): number {
  const dayOf = (s: EventSighting) => localDayKey(new Date(s.createdAt));
  // Hafta sonu özel bir güne denk gelirse o günün görmesi yalnızca özel güne sayılır.
  const during = sightings.filter((s) => {
    const day = dayOf(s);
    return day >= e.from && day <= e.to && (e.theme === 'hood' || eventForDay(day)?.key === e.key);
  });
  const ids = new Set(during.map((s) => s.catId));
  let n = 0;
  switch (e.quest) {
    case 'cats':
      n = ids.size;
      break;
    case 'hood': {
      const here = new Set(cats.filter((c) => stopForCat(c)?.id === e.stop).map((c) => c.id));
      n = [...ids].filter((id) => here.has(id)).length;
      break;
    }
    case 'newCats': {
      const known = new Set(sightings.filter((s) => dayOf(s) < e.from).map((s) => s.catId));
      n = [...ids].filter((id) => !known.has(id)).length;
      break;
    }
    case 'areas': {
      const area = new Map(cats.map((c) => [c.id, normalizeArea(c.area)]));
      n = new Set([...ids].map((id) => area.get(id)).filter(Boolean)).size;
      break;
    }
    case 'sides':
      n = new Set(during.map((s) => districtById(s.district)?.side).filter(Boolean)).size;
      break;
    case 'early':
      n = during.some((s) => {
        const h = istanbulHour(new Date(s.createdAt));
        return h >= 4 && h < 10;
      })
        ? 1
        : 0;
      break;
  }
  return Math.min(n, e.target);
}

/** Kazanılmış hatıra pulları, en yenisi başta. */
export function earnedEvents(sightings: EventSighting[], cats: EventCat[]): KeddyEvent[] {
  const events = new Map<string, KeddyEvent>();
  for (const s of sightings) {
    const day = localDayKey(new Date(s.createdAt));
    for (const e of [eventForDay(day), hoodForDay(day)]) if (e) events.set(e.key, e);
  }
  return [...events.values()].filter((e) => eventProgress(e, sightings, cats) >= e.target).sort((a, b) => b.from.localeCompare(a.from));
}

/** Haftanın semtinin adı (iki dilde aynı). */
export const hoodName = (e: KeddyEvent) => (e.stop && stopById(e.stop)?.name) || '';
