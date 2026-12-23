import { localDayKey } from '../src/lib/tasks';
import { PASSPORT_STOPS, stopById } from '../src/lib/passport';
import { describe, expect, it } from 'vitest';
import { daysLeft, earnedEvents, type EventSighting, eventForDay, eventProgress, hoodForDay, hoodName, type KeddyEvent } from '../src/lib/events';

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
    const cats = [{ id: 'a', area: 'Moda' }, { id: 'b', area: 'moda ' }, { id: 'c', area: 'Balat' }].map((c) => ({ ...c, lat: 41, lng: 29 }));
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

describe('haftanın semti', () => {
  it('pazartesi değişir, bütün hafta aynıdır, dokuz haftada bütün durakları gezer', () => {
    const mon = hoodForDay('2026-12-21');
    expect(mon).toMatchObject({ key: 'hood:2026-12-21', from: '2026-12-21', to: '2026-12-27', target: 2 });
    expect(hoodForDay('2026-12-27')).toEqual(mon);
    expect(hoodForDay('2026-12-28').stop).not.toBe(mon.stop);
    expect(hoodForDay('2027-01-01').from).toBe('2026-12-28');
    const stops = Array.from({ length: PASSPORT_STOPS.length }, (_, i) => hoodForDay(localDayKey(new Date(2026, 11, 21 + i * 7))).stop);
    expect(new Set(stops).size).toBe(PASSPORT_STOPS.length);
  });
  it('yalnızca o semtte ve o hafta görülen iki farklı kedi bitirir; pulu kalır', () => {
    const e = hoodForDay('2026-12-21');
    const stop = stopById(e.stop!)!;
    const other = PASSPORT_STOPS.find((p) => p.id !== e.stop)!;
    const cat = (id: string, p: typeof stop) => ({ id, area: p.name, lat: p.lat, lng: p.lng });
    const cats = [cat('a', stop), cat('b', stop), cat('c', other)];
    expect(eventProgress(e, [s('a', '2026-12-21'), s('a', '2026-12-22'), s('c', '2026-12-22'), s('b', '2026-12-20')], cats)).toBe(1);
    const done = [s('a', '2026-12-21'), s('b', '2026-12-27')];
    expect(eventProgress(e, done, cats)).toBe(2);
    expect(earnedEvents(done, cats).map((x) => x.key)).toEqual(['hood:2026-12-21']);
    expect(hoodName(e)).toBe(stop.name);
  });
});
