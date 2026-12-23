import { describe, expect, it } from 'vitest';
import { areaCollections, localDayKey, normalizeArea, streak, taskProgress, tasksForDay, TASKS_PER_DAY } from '../src/lib/tasks';

const at = (catId: string, day: number, lat = 41, lng = 29) => ({
  catId,
  createdAt: new Date(2026, 11, day, 12).toISOString(),
  lat,
  lng,
});
const D = (day: number) => localDayKey(new Date(2026, 11, day));
const cats = [
  { id: 'a', area: 'Kadıköy' },
  { id: 'b', area: 'kadıköy ' },
  { id: 'c', area: 'Galata' },
  { id: 'd', area: 'Galata' },
];

describe('daily tasks', () => {
  it('picks 3 distinct tasks per day, always including seeOne, deterministically', () => {
    for (let d = 1; d <= 31; d++) {
      const ts = tasksForDay(D(d));
      expect(ts).toHaveLength(TASKS_PER_DAY);
      expect(new Set(ts).size).toBe(TASKS_PER_DAY);
      expect(ts[0]).toBe('seeOne');
      expect(tasksForDay(D(d))).toEqual(ts);
    }
  });
  it('counts only today, and separates new vs known cats', () => {
    const s = [at('a', 10), at('a', 11), at('b', 11), at('c', 11)];
    expect(taskProgress('seeThree', D(11), s, cats)).toBe(3);
    expect(taskProgress('meetNew', D(11), s, cats)).toBe(1);
    expect(taskProgress('revisit', D(11), s, cats)).toBe(1);
    expect(taskProgress('twoAreas', D(11), s, cats)).toBe(2);
    expect(taskProgress('seeOne', D(12), s, cats)).toBe(0);
  });
  it('newSpot needs a known cat in a new cell', () => {
    expect(taskProgress('newSpot', D(11), [at('a', 10), at('a', 11)], cats)).toBe(0);
    expect(taskProgress('newSpot', D(11), [at('a', 10), at('a', 11, 41.01)], cats)).toBe(1);
    expect(taskProgress('newSpot', D(11), [at('a', 11, 41.01)], cats)).toBe(0);
  });
  const days = (...ds: number[]) => ds.map((d) => at('a', d));
  it('seri: günde bir kedi yeter, bugün henüz görülmediyse kopmaz', () => {
    expect(streak(D(9), days(7, 8, 9))).toBe(3);
    expect(streak(D(10), days(7, 8, 9))).toBe(3);
    expect(streak(D(9), [...days(9), at('b', 9), at('c', 9)])).toBe(1);
  });
  it('seri: haftada bir boş gün sayılmaz ama bozmaz; ikincisi bozar', () => {
    expect(streak(D(9), days(6, 7, 9))).toBe(3); // 8 mola
    expect(streak(D(11), days(8, 9))).toBe(2); // dün mola, bugün daha bitmedi
    expect(streak(D(12), days(8, 9))).toBe(0); // iki gün üst üste boş
    expect(streak(D(12), days(7, 8, 10, 12))).toBe(2); // 11 mola, 9 fazla yakın
    expect(streak(D(16), days(7, 9, 10, 11, 12, 13, 14, 16))).toBe(8); // 15 ve 8 mola: arası 7 gün
    expect(streak(D(16), days(7, 8, 10, 11, 12, 13, 14, 16))).toBe(6); // 15 ve 9: arası 6 gün
  });
});

describe('neighborhood collections', () => {
  it('merges spellings and gives tiers', () => {
    expect(normalizeArea('  KADIKÖY ')).toBe('kadıköy');
    const cols = areaCollections(cats, new Set(['a', 'b']));
    const k = cols.find((c) => c.key === 'kadıköy')!;
    expect(k.total).toBe(2);
    expect(k.mine).toBe(2);
    expect(k.tier).toBe(null);
    expect(k.next).toEqual({ key: 'bronze', need: 3 });
    const big = Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, area: 'Moda' }));
    const m = areaCollections(big, new Set(big.map((c) => c.id)))[0];
    expect(m.tier).toBe('gold');
    expect(m.rewardUnlocked).toBe(true);
    expect(m.next).toBe(null);
  });
});
