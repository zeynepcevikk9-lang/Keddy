import { describe, expect, it } from 'vitest';
import { bondLevel, bondProgress, totalXp, unlocksFor, userTitle, POINTS } from '../src/lib/levels';

const s = (catId: string, day: number, lat = 41, lng = 29) => ({
  catId,
  createdAt: new Date(2026, 11, day, 12).toISOString(),
  lat,
  lng,
});

describe('bond levels', () => {
  it('counts distinct days, not repeated sightings', () => {
    expect(bondLevel([s('a', 1), s('a', 1), s('a', 1)])).toBe(1);
    expect(bondLevel([s('a', 1), s('a', 2)])).toBe(2);
    expect(bondLevel([1, 2, 3, 4].map((d) => s('a', d)))).toBe(3);
  });
  it('caps at Legend (6)', () => {
    expect(bondLevel(Array.from({ length: 25 }, (_, i) => s('a', i + 1)))).toBe(6);
    expect(bondProgress(Array.from({ length: 25 }, (_, i) => s('a', i + 1)))).toBe(1);
  });
  it('unlocks nickname at 2 and hat at 3', () => {
    expect(unlocksFor(1).nickname).toBe(false);
    expect(unlocksFor(2).nickname).toBe(true);
    expect(unlocksFor(3).hat).toBe(true);
  });
});

describe('xp', () => {
  it('gives day points once per cat per day and place bonus only for new places', () => {
    const xp = totalXp([s('a', 1), s('a', 1), s('a', 2, 41.001, 29)], new Set(['a']));
    expect(xp).toBe(POINTS.firstDiscovery + 2 * POINTS.newDay + POINTS.newPlace);
  });
  it('titles', () => {
    expect(userTitle(0)).toBe('kitten');
    expect(userTitle(180)).toBe('street');
    expect(userTitle(1700)).toBe('detective');
    expect(userTitle(6000)).toBe('sultan');
  });
});
