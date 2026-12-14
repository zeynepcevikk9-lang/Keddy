import { describe, expect, it } from 'vitest';
import { clockFor, daypart, emptyHistogram, favoriteDaypart, istanbulHour, likelyAround, ownHistograms, peakWindow } from '../src/lib/catClock';

const hist = (pairs: [number, number][]) => {
  const h = emptyHistogram();
  for (const [hour, n] of pairs) h[hour] = n;
  return h;
};

describe('İstanbul saati', () => {
  it('UTC zamanı İstanbul saatine çevirir (UTC+3)', () => {
    expect(istanbulHour(new Date('2026-12-14T05:30:00Z'))).toBe(8);
    expect(istanbulHour(new Date('2026-12-14T22:10:00Z'))).toBe(1);
  });
});

describe('kendi görmelerden saat', () => {
  it('aynı gün aynı saatteki görmeleri tek sayar', () => {
    const h = ownHistograms([
      { catId: 'a', createdAt: '2026-12-14T05:01:00Z' },
      { catId: 'a', createdAt: '2026-12-14T05:40:00Z' },
      { catId: 'a', createdAt: '2026-12-15T05:10:00Z' },
      { catId: 'b', createdAt: '2026-12-14T16:00:00Z' },
    ]);
    expect(h.a[8]).toBe(2);
    expect(h.b[19]).toBe(1);
  });
  it('ortak veri varsa onu, yoksa kendi verisini kullanır', () => {
    const own = { a: hist([[8, 1]]) };
    expect(clockFor('a', { a: hist([[9, 4]]) }, own)?.source).toBe('community');
    expect(clockFor('a', {}, own)?.source).toBe('mine');
    expect(clockFor('z', {}, own)).toBeNull();
  });
});

describe('yoğun pencere ve gün bölümü', () => {
  it('en yoğun 3 saati bulur, gece yarısını aşabilir', () => {
    expect(peakWindow(hist([[7, 2], [8, 3], [9, 1], [20, 1]]))).toMatchObject({ start: 7, end: 10 });
    expect(peakWindow(hist([[23, 2], [0, 2], [1, 2], [12, 1]]))).toMatchObject({ start: 23, end: 2 });
    expect(peakWindow(hist([[22, 4]]))).toMatchObject({ start: 21, end: 0 });
    expect(peakWindow(emptyHistogram())).toBeNull();
  });
  it('gün bölümleri', () => {
    expect(daypart(6)).toBe('morning');
    expect(daypart(12)).toBe('noon');
    expect(daypart(17)).toBe('afternoon');
    expect(daypart(21)).toBe('evening');
    expect(daypart(2)).toBe('night');
    expect(favoriteDaypart(hist([[20, 3], [21, 1], [8, 2]]))).toBe('evening');
  });
  it('"şimdi ortalıkta" tek görmeyle karar vermez', () => {
    expect(likelyAround(hist([[8, 1]]), 8)).toBe(false);
    expect(likelyAround(hist([[8, 2], [20, 3]]), 9)).toBe(true);
    expect(likelyAround(hist([[8, 1], [20, 9]]), 8)).toBe(false);
    expect(likelyAround(hist([[23, 2], [0, 2]]), 0)).toBe(true);
  });
});
