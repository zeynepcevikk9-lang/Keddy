// Günün sahnesi, haftalık sıralama.
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../src/data/guide';
import { dayPart, routePicks } from '../src/lib/dayPart';
import { boardRows, type WeekBoard } from '../src/lib/weekBoard';

describe('günün sahnesi', () => {
  it('İstanbul güneşine göre sabah, gün, akşam, gece', () => {
    // 23 Aralık: gün doğumu ~08:25, batımı ~17:40 (TSİ)
    expect(['2026-12-23T06:00:00Z', '2026-12-23T10:00:00Z', '2026-12-23T14:20:00Z', '2026-12-23T19:00:00Z'].map((d) => dayPart(new Date(d)))).toEqual(['morning', 'day', 'evening', 'night']);
    // yazın 20:00 hâlâ akşam
    expect(dayPart(new Date('2027-06-21T17:00:00Z'))).toBe('evening');
  });
  it('gece rota önerilmez; gündüz hep bir öneri var ve gün içinde değişmez', () => {
    expect(routePicks('night', ROUTES, 3, false)).toEqual([]);
    for (const part of ['morning', 'day', 'evening'] as const) {
      for (let d = 0; d < 40; d++) expect(routePicks(part, ROUTES, d, d % 2 === 0).length, `${part} ${d}`).toBeGreaterThan(0);
      expect(routePicks(part, ROUTES, 5, false)).toEqual(routePicks(part, ROUTES, 5, false));
    }
  });
});

describe('haftanın kedi kaşifi', () => {
  const row = (place: number, me = false) => ({ place, username: `u${place}`, cats: 20 - place, me });
  const board = (mePlace: number): WeekBoard => ({ joined: true, champion: null, top: Array.from({ length: 10 }, (_, i) => row(i + 1, i + 1 === mePlace)), me: { place: mePlace, cats: 4 } });
  it('kısa listede ilk 5; görünmüyorsam kendi satırım altta bir kez', () => {
    expect(boardRows(board(3), false)).toMatchObject({ rows: { length: 5 }, mine: null });
    expect(boardRows(board(8), false).mine).toEqual({ place: 8, cats: 4 });
    expect(boardRows(board(8), true)).toMatchObject({ rows: { length: 10 }, mine: null });
    expect(boardRows(board(23), true).mine).toEqual({ place: 23, cats: 4 });
  });
});
