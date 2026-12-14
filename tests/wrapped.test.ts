import { describe, expect, it } from 'vitest';
import { computeWrapped, defaultPeriod, monthlyRecapDue, periodFor } from '../src/lib/wrapped';

const cat = (id: string, name: string, area: string, lat = 41.0259, lng = 28.9745, by: string | null = 'me', createdAt = '2026-11-02T06:00:00Z') => ({
  id, name, area, lat, lng, firstDiscovererId: by, createdAt, photoPath: null,
});
const s = (catId: string, iso: string) => ({ catId, createdAt: iso, lat: 41.0259, lng: 28.9745 });

describe('dönemler', () => {
  it('bu ay, geçen ay, bu yıl', () => {
    const now = new Date(2026, 0, 5, 12);
    const last = periodFor('lastMonth', now);
    expect(last.year).toBe(2025);
    expect(last.month).toBe(11);
    expect(last.end.getTime()).toBe(new Date(2026, 0, 1).getTime());
    expect(periodFor('year', now).start.getTime()).toBe(new Date(2026, 0, 1).getTime());
  });
  it('ayın ilk haftasında geçen ayı önerir', () => {
    expect(defaultPeriod(new Date(2026, 11, 3), true)).toBe('lastMonth');
    expect(defaultPeriod(new Date(2026, 11, 3), false)).toBe('month');
    expect(defaultPeriod(new Date(2026, 11, 14), true)).toBe('month');
  });
  it('aylık özet hatırlatması ay başına bir kez', () => {
    const now = new Date(2026, 11, 2);
    expect(monthlyRecapDue(now, 3, null)).toBe(true);
    expect(monthlyRecapDue(now, 3, '2026-11')).toBe(false);
    expect(monthlyRecapDue(now, 0, null)).toBe(false);
    expect(monthlyRecapDue(new Date(2026, 11, 9), 3, null)).toBe(false);
  });
});

describe('özet', () => {
  const cats = [cat('a', 'Pamuk', 'Galata'), cat('b', 'Duman', 'galata '), cat('c', 'Tarçın', 'Kadıköy', 40.9905, 29.0255, 'other'), cat('d', 'Eski', 'Moda', 40.98, 29.02, 'me', '2026-10-01T06:00:00Z')];
  const all = [
    s('d', '2026-10-10T06:00:00Z'), // önceki ay
    s('a', '2026-11-03T05:00:00Z'),
    s('a', '2026-11-04T05:30:00Z'),
    s('a', '2026-11-05T17:00:00Z'),
    s('b', '2026-11-05T17:20:00Z'),
    s('c', '2026-11-05T18:00:00Z'),
    s('d', '2026-11-20T19:00:00Z'),
    s('a', '2026-12-01T06:00:00Z'), // sonraki ay
  ];
  const p = periodFor('month', new Date(2026, 10, 15));
  const w = computeWrapped(all, cats, 'me', p, { a: 'Paşa' });

  it('sayılar', () => {
    expect(w.sightings).toBe(6);
    expect(w.cats).toBe(4);
    expect(w.newCats).toBe(3); // d önceden tanıdık
    expect(w.named).toBe(2); // a, b bu ay ilk keşif (c başkasının, d ekimde)
    expect(w.areas).toBe(3); // Galata (iki yazım tek), Kadıköy, Moda
    expect(w.activeDays).toBe(4);
    expect(w.longestRun).toBe(3); // 3-4-5 Kasım
  });
  it('favoriler', () => {
    expect(w.topCat).toMatchObject({ id: 'a', name: 'Paşa', days: 3 });
    expect(w.topArea).toMatchObject({ cats: 2 });
    expect(w.bestDay).toMatchObject({ day: '2026-11-05', cats: 3 });
    expect(w.persona).toBe('evening'); // 20:00, 20:20, 21:00 İstanbul
  });
  it('boş dönem', () => {
    const e = computeWrapped(all, cats, 'me', periodFor('month', new Date(2026, 5, 1)));
    expect(e.sightings).toBe(0);
    expect(e.topCat).toBeNull();
    expect(e.persona).toBeNull();
  });
});
