import { describe, expect, it } from 'vitest';
import { EMPTY_LOG, inQuietHours, markNearby, pickNearby, reminderDue, type ReminderState, reminderText, roughDistance } from '../src/lib/notify';

const at = (h: number, m = 0) => new Date(2026, 11, 14, h, m);
const base: ReminderState = {
  enabled: true,
  hour: 19,
  quiet: true,
  day: '2026-12-14',
  allDone: false,
  left: 2,
  streak: 3,
  lastSentDay: null,
  today: { title: 'today', body: 'b' },
  next: { title: 'next', body: 'b' },
};

describe('sessiz saatler', () => {
  it('22:00–08:00 arası sessiz', () => {
    expect(inQuietHours(at(22), true)).toBe(true);
    expect(inQuietHours(at(7, 59), true)).toBe(true);
    expect(inQuietHours(at(8), true)).toBe(false);
    expect(inQuietHours(at(23), false)).toBe(false);
  });
});

describe('seri hatırlatması', () => {
  it('saatinden önce gelmez, sonra bir kez gelir', () => {
    expect(reminderDue(base, at(18, 59), '2026-12-14')).toBe(false);
    expect(reminderDue(base, at(19, 1), '2026-12-14')).toBe(true);
    expect(reminderDue({ ...base, lastSentDay: '2026-12-14' }, at(20), '2026-12-14')).toBe(false);
  });
  it('görevler bittiyse ya da kapalıysa gelmez', () => {
    expect(reminderDue({ ...base, allDone: true }, at(20), '2026-12-14')).toBe(false);
    expect(reminderDue({ ...base, enabled: false }, at(20), '2026-12-14')).toBe(false);
  });
  it('sessiz saatte gelmez', () => {
    expect(reminderDue(base, at(22, 30), '2026-12-14')).toBe(false);
    expect(reminderDue({ ...base, quiet: false }, at(22, 30), '2026-12-14')).toBe(true);
  });
  it('dünkü "bitti" durumu bugünü engellemez; ertesi günün metni kullanılır', () => {
    const s = { ...base, allDone: true, day: '2026-12-13' };
    expect(reminderDue(s, at(19), '2026-12-14')).toBe(true);
    expect(reminderText(s, '2026-12-14').title).toBe('next');
    expect(reminderText(base, '2026-12-14').title).toBe('today');
  });
});

describe('yakındaki kedi', () => {
  const me = { lat: 41.0258, lng: 28.9744 };
  const cats = [
    { id: 'near', name: 'Pamuk', lat: 41.0262, lng: 28.9746 }, // ~50 m
    { id: 'nearer', name: 'Duman', lat: 41.0259, lng: 28.9745 }, // ~15 m
    { id: 'far', name: 'Tarçın', lat: 41.04, lng: 28.99 },
  ];
  const day = '2026-12-14';
  it('en yakın, bugün görülmemiş kediyi seçer', () => {
    expect(pickNearby(me, cats, new Set(), EMPTY_LOG, at(12), day, true)?.cat.id).toBe('nearer');
    expect(pickNearby(me, cats, new Set(['nearer']), EMPTY_LOG, at(12), day, true)?.cat.id).toBe('near');
  });
  it('uzaktakileri, bugün bildirilenleri ve bekleme süresini dikkate alır', () => {
    expect(pickNearby(me, [cats[2]], new Set(), EMPTY_LOG, at(12), day, true)).toBeNull();
    const log = markNearby(EMPTY_LOG, 'nearer', at(12), day);
    expect(pickNearby(me, cats, new Set(), log, at(12, 5), day, true)).toBeNull(); // bekleme
    expect(pickNearby(me, cats, new Set(), log, at(12, 30), day, true)?.cat.id).toBe('near');
  });
  it('sessiz saatte bildirmez', () => {
    expect(pickNearby(me, cats, new Set(), EMPTY_LOG, at(23), day, true)).toBeNull();
  });
  it('eski günlerin kayıtlarını temizler', () => {
    const old = { lastAt: 0, perCat: { a: '2026-12-01' } };
    expect(markNearby(old, 'b', at(12), day).perCat).toEqual({ b: day });
  });
  it('mesafeyi yaklaşık gösterir', () => {
    expect(roughDistance(12)).toBe('50 m');
    expect(roughDistance(138)).toBe('150 m');
  });
});
