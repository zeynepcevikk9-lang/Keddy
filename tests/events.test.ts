import { describe, expect, it } from 'vitest';
import { daysLeft, earnedEvents, type EventSighting, eventForDay, eventProgress, type KeddyEvent } from '../src/lib/events';

const at = (day: string, hour = 12) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour).toISOString();
};
const s = (catId: string, day: string, district = 'kadikoy', hour = 12): EventSighting => ({ catId, createdAt: at(day, hour), district });
const weekend = (quest: KeddyEvent['quest'], target: number): KeddyEvent => ({ ...eventForDay('2026-11-07')!, quest, target });

describe('özel gün ve hafta sonu görevleri', () => {
  it('hafta içi yok; cumartesi ve pazar aynı görev', () => {
    expect(eventForDay('2026-12-23')).toBeNull();
    const sat = eventForDay('2026-11-07')!;
    expect(sat).toMatchObject({ key: 'weekend:2026-11-07', from: '2026-11-07', to: '2026-11-08' });
    expect(eventForDay('2026-11-08')).toEqual(sat);
    expect([daysLeft(sat, '2026-11-07'), daysLeft(sat, '2026-11-08')]).toEqual([2, 1]);
  });
  it('görev her hafta sonu değişir', () => {
    expect(eventForDay('2026-11-14')!.quest).not.toBe(eventForDay('2026-11-07')!.quest);
  });
  it('yılbaşı yılı aşar ve hafta sonunun önüne geçer', () => {
    const e = eventForDay('2026-12-26')!;
    expect(e).toMatchObject({ key: 'newyear:2026-12-24', to: '2027-01-02' });
    expect(eventForDay('2027-01-02')).toEqual(e);
    expect(eventForDay('2027-01-03')!.theme).toBe('weekend');
  });
  it('yılbaşına denk gelen cumartesi pazarın hafta sonu görevine sayılmaz', () => {
    const sunday = eventForDay('2027-01-03')!;
    expect(eventProgress({ ...sunday, quest: 'cats', target: 4 }, [s('a', '2027-01-02'), s('b', '2027-01-03')], [])).toBe(1);
  });
  it('iki yaka, yeni kedi, erken saat, semt', () => {
    const cats = [{ id: 'a', area: 'Moda' }, { id: 'b', area: 'moda ' }, { id: 'c', area: 'Balat' }];
    const all = [s('a', '2026-11-01'), s('a', '2026-11-07'), s('b', '2026-11-08'), s('c', '2026-11-08', 'fatih')];
    expect(eventProgress(weekend('sides', 2), all, cats)).toBe(2);
    expect(eventProgress(weekend('sides', 2), all.slice(0, 3), cats)).toBe(1);
    expect(eventProgress(weekend('newCats', 2), all, cats)).toBe(2);
    expect(eventProgress(weekend('areas', 2), all.slice(0, 3), cats)).toBe(1);
    expect(eventProgress(weekend('early', 1), [{ ...s('a', '2026-11-07'), createdAt: '2026-11-07T05:30:00Z' }], cats)).toBe(1);
    expect(eventProgress(weekend('early', 1), [{ ...s('a', '2026-11-07'), createdAt: '2026-11-07T07:00:00Z' }], cats)).toBe(0);
  });
  it('biten görevler pul olur, yarım kalan olmaz', () => {
    const all = [s('a', '2026-12-24'), s('b', '2026-12-27'), s('c', '2027-01-01'), s('a', '2027-02-17'), s('a', '2027-04-05')];
    expect(earnedEvents(all, []).map((e) => e.key)).toEqual(['catday:2027-02-17', 'newyear:2026-12-24']);
  });
});
