import { describe, expect, it } from 'vitest';
import { weekLayout } from '../src/lib/weekCard';
import { weekMoments } from '../src/lib/weekMoments';
import { periodFor } from '../src/lib/wrapped';

const now = new Date(2026, 11, 23, 15);
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
const s = (id: string, catId: string, createdAt: string, extra: { photoPath?: string | null; moment?: 'sleeping' | null } = {}) => ({
  id, catId, createdAt, photoPath: `${id}.jpg`, moment: null, ...extra,
});
const pick = (all: ReturnType<typeof s>[], limit?: number) => {
  const p = periodFor('week', now);
  return weekMoments(all, p.start, p.end, limit);
};

describe('haftanın en güzel anları', () => {
  it('bugün dahil son yedi gün', () => {
    const p = periodFor('week', now);
    expect(p.start.getTime()).toBe(new Date(2026, 11, 17).getTime());
    expect(p.end.getTime()).toBe(new Date(2026, 11, 24).getTime());
    expect(pick([s('eski', 'a', at(16, 23)), s('ilk', 'b', at(17, 0))]).map((m) => m.sightingId)).toEqual(['ilk']);
  });
  it('kedi başına bir an, akış sırasıyla', () => {
    const r = pick([s('1', 'a', at(18)), s('2', 'a', at(20)), s('3', 'b', at(19))]);
    expect(r.map((m) => m.sightingId)).toEqual(['1', '3']); // a için ilk tanışma öne geçer
    expect(r.every((m) => m.isNew)).toBe(true);
  });
  it('sınır dolunca yeni tanışma ve kedi anı öne geçer', () => {
    const r = pick([s('0', 'a', at(1)), s('1', 'a', at(22)), s('00', 'b', at(1)), s('2', 'b', at(18), { moment: 'sleeping' }), s('3', 'c', at(17))], 2);
    expect(r.map((m) => m.sightingId)).toEqual(['3', '2']);
    expect(r.map((m) => m.isNew)).toEqual([true, false]);
  });
  it('fotoğrafsız görme seçilmez', () => {
    expect(pick([s('1', 'a', at(20), { photoPath: null })])).toEqual([]);
  });
  it('paylaşım kartında her fotoğrafa bir yer', () => {
    for (const n of [1, 2, 3, 4]) expect(weekLayout(n)).toHaveLength(n);
  });
});
