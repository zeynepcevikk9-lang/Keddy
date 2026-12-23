import { describe, expect, it } from 'vitest';
import { catchReward } from '../src/lib/catchReward';

const cat = (id: string, by: string | null = null) => ({ id, area: 'Moda', firstDiscovererId: by });
const s = (catId: string, createdAt: string, lat = 41) => ({ catId, createdAt, lat, lng: 29 });

describe('yakalama kazancı', () => {
  it('yeni keşif: 25 + 10 puan ve günün ilk görevi', () => {
    const r = catchReward([s('a', '2026-12-23T09:00:00Z')], [cat('a', 'me')], 'me', 'a')!;
    expect(r).toMatchObject({ gained: 35, before: 0, after: 35 });
    expect(r.tasksDone).toContain('seeOne');
  });
  it('başkasının kedisi: yalnızca yeni gün puanı', () => {
    expect(catchReward([s('a', '2026-12-23T09:00:00Z')], [cat('a', 'other')], 'me', 'a')!.gained).toBe(10);
  });
  it('kendi keşfini başka gün yeni yerde görmek: keşif puanı yeniden sayılmaz', () => {
    const r = catchReward([s('a', '2026-12-20T09:00:00Z'), s('a', '2026-12-23T09:00:00Z', 41.01)], [cat('a', 'me')], 'me', 'a')!;
    expect(r.gained).toBe(15);
  });
  it('aynı gün aynı yer puan getirmez; görme yoksa kazanç da yok', () => {
    const all = [s('a', '2026-12-23T09:00:00Z'), s('a', '2026-12-23T10:00:00Z')];
    expect(catchReward(all, [cat('a')], 'me', 'a')!.gained).toBe(0);
    expect(catchReward(all, [cat('b')], 'me', 'b')).toBeNull();
  });
});
