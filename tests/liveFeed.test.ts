import { describe, expect, it } from 'vitest';
import type { Cat } from '../src/data/types';
import { LIVE_MAX, liveItems } from '../src/lib/liveFeed';

const NOW = Date.parse('2026-12-23T12:00:00Z');
const cat = (id: string, hoursAgo: number, by = 'other', area = 'Moda'): Cat => ({
  id, name: id, area, lat: 41, lng: 29, photoPath: null, firstDiscovererId: by, firstDiscovererNickname: null, sighterCount: 1,
  createdAt: new Date(NOW - hoursAgo * 3600_000).toISOString(),
});
const brief = (r: ReturnType<typeof liveItems>) => r.map((x) => `${x.cat.id}:${x.kind}`);

describe('şimdi İstanbul’da', () => {
  it('görmeler önce, sonra başkalarının yeni kedileri; bir kedi bir kez', () => {
    const cats = [cat('a', 2), cat('b', 500), cat('c', 30), cat('benim', 5, 'me')];
    expect(brief(liveItems([{ catId: 'b', bucket: 'today' }, { catId: 'a', bucket: 'soon' }], cats, 'me', NOW))).toEqual(['b:today', 'a:soon', 'c:newCat']);
  });
  it('yarım saatten yeni, haftadan eski, semtsiz ya da bilinmeyen kedi çıkmaz', () => {
    expect(liveItems([{ catId: 'yok', bucket: 'soon' }], [cat('a', 0.2), cat('b', 200), cat('c', 5, 'other', '')], 'me', NOW)).toEqual([]);
  });
  it('en çok beş haber', () => {
    expect(liveItems([], Array.from({ length: 9 }, (_, i) => cat(`k${i}`, i + 1)), 'me', NOW)).toHaveLength(LIVE_MAX);
  });
});
