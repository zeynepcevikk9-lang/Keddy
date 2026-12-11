import { describe, expect, it } from 'vitest';
import { areaCollections, dailyTasks, localDayKey, normalizeArea, streak, taskProgress, tasksForDay, TASKS_PER_DAY } from '../src/lib/tasks';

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
  it('streak counts consecutive fully-done days and tolerates an unfinished today', () => {
    // Her gün her görevi bitiren yoğun bir kayıt: dünden tanıdık kedi + iki semtten yeni kediler + yeni yer
    const s = [] as ReturnType<typeof at>[];
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, area: i % 2 ? 'Moda' : 'Balat' }));
    s.push(at('n0', 4));
    for (let d = 5; d <= 9; d++) {
      s.push(at('n0', d, 41 + d / 100));
      for (let k = 0; k < 3; k++) s.push(at(`n${d * 3 + k}`, d));
    }
    const all = [...cats, ...many];
    expect(dailyTasks(D(9), s, all).every((t) => t.done)).toBe(true);
    expect(streak(D(9), s, all)).toBe(5);
    expect(streak(D(10), s, all)).toBe(5); // bugün henüz bitmedi
    expect(streak(D(11), s, all)).toBe(0); // dün kaçtı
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
