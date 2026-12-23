// Atlas, günün sahnesi, haftalık sıralama ve kart yükselmesi.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../src/data/guide';
import { rarityUp } from '../src/lib/cardRarity';
import { ATLAS_COATS, atlasFound, catAtlas, seldomSeen, untagged } from '../src/lib/catAtlas';
import { dayPart, routePicks } from '../src/lib/dayPart';
import { RESERVED_USERNAMES, usernameBlocked } from '../src/lib/username';
import { boardRows, type WeekBoard } from '../src/lib/weekBoard';

describe('Kedi Atlası', () => {
  const cats = [
    { id: 'a', name: 'Şükrü', area: 'Moda', coat: ATLAS_COATS[0] },
    { id: 'b', name: 'Pamuk', area: 'Moda', coat: ATLAS_COATS[0] },
    { id: 'c', name: 'Gece', area: 'Balat', coat: ATLAS_COATS[1] },
    { id: 'd', name: 'Etiketsiz', area: 'Balat', coat: null },
  ];
  const see = (catId: string, day: number, photoPath: string | null = null) => ({ catId, createdAt: `2026-12-0${day}T09:00:00Z`, photoPath });
  it('dokuz renk; ilk tanışılan kedi boşluğu doldurur, sayı farklı kedidir', () => {
    const slots = catAtlas(cats, [see('b', 2, 'eski'), see('a', 3, 'yeni'), see('b', 4), see('d', 5)]);
    expect(slots).toHaveLength(9);
    expect(atlasFound(slots)).toBe(1);
    expect(slots[0]).toMatchObject({ mine: 2, firstCat: { id: 'b' }, photoPath: 'yeni', areas: [] });
    expect(slots[1]).toMatchObject({ mine: 0, firstCat: null, areas: ['Balat'] });
    expect(untagged(cats, [see('d', 5), see('a', 3)]).map((c) => c.id)).toEqual(['d']);
  });
  it('az kediyle "az görülür" denmez', () => {
    expect(seldomSeen(ATLAS_COATS[1], cats)).toBe(false);
    const many = [...Array(60)].map((_, i) => ({ coat: ATLAS_COATS[i === 0 ? 1 : 0] }));
    expect(seldomSeen(ATLAS_COATS[1], many)).toBe(true);
    expect(seldomSeen(ATLAS_COATS[0], many)).toBe(false);
  });
});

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
  it('alınamayan adlar sunucudakiyle aynı', () => {
    const sql = readFileSync('supabase/migrations/0019_week_board.sql', 'utf8');
    const list = sql.match(/not in \(([^)]+)\) -- username:reserved/)![1];
    expect(list.split(',').map((x) => x.trim().replace(/'/g, ''))).toEqual(RESERVED_USERNAMES);
    for (const n of ['keddy', 'orospu_34', 'oro_spu', 'mal_kedi']) expect(usernameBlocked(n), n).toBe(true);
    for (const n of ['malatyali_kedi', 'moda_kedicisi', 'ayse', 'sikinti_yok']) expect(usernameBlocked(n), n).toBe(false);
  });
});

describe('kart yükselmesi', () => {
  it('yalnızca nadirlik basamağı geçilince (4, 12, 20 gün)', () => {
    expect([rarityUp(0, 1), rarityUp(1, 2), rarityUp(2, 3), rarityUp(3, 4), rarityUp(4, 5), rarityUp(5, 6)]).toEqual([false, false, true, false, true, true]);
  });
});
