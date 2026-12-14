import { describe, expect, it } from 'vitest';
import { passport, PASSPORT_STOPS, stopForCat } from '../src/lib/passport';

describe('passport stops', () => {
  it('matches by neighborhood name, ignoring case and spaces, and by alias', () => {
    expect(stopForCat({ area: ' KADIKÖY', lat: 0, lng: 0 })?.id).toBe('kadikoy');
    expect(stopForCat({ area: 'Hagia Sophia', lat: 0, lng: 0 })?.id).toBe('sultanahmet');
  });

  it('falls back to the nearest stop by location', () => {
    expect(stopForCat({ area: 'kule dibi', lat: 41.0258, lng: 28.974 })?.id).toBe('galata');
    expect(stopForCat({ area: '', lat: 41.0224, lng: 28.9783 })?.id).toBe('karakoy');
  });

  it('returns null far from every stop', () => {
    expect(stopForCat({ area: 'Sarıyer', lat: 41.17, lng: 29.05 })).toBeNull();
  });

  it('has bilingual notes for every stop', () => {
    for (const s of PASSPORT_STOPS) {
      expect(s.note.tr.length).toBeGreaterThan(10);
      expect(s.note.en.length).toBeGreaterThan(10);
    }
  });

  it('counts distinct cats per stop and the first stamp date', () => {
    const cats = [
      { id: 'a', area: 'Balat', lat: 0, lng: 0 },
      { id: 'b', area: 'balat', lat: 0, lng: 0 },
      { id: 'c', area: 'Moda', lat: 0, lng: 0 },
    ];
    const sightings = [
      { catId: 'a', createdAt: '2026-12-12T10:00:00Z' },
      { catId: 'a', createdAt: '2026-12-10T10:00:00Z' },
      { catId: 'b', createdAt: '2026-12-11T10:00:00Z' },
    ];
    const p = passport(cats, sightings);
    expect(p).toHaveLength(PASSPORT_STOPS.length);
    const balat = p.find((s) => s.stop.id === 'balat')!;
    expect(balat.cats).toBe(2);
    expect(balat.earnedAt).toBe('2026-12-10T10:00:00Z');
    const moda = p.find((s) => s.stop.id === 'moda')!;
    expect(moda.cats).toBe(0);
    expect(moda.earnedAt).toBeNull();
  });
});
