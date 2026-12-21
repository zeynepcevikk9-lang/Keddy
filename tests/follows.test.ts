import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ackLocal,
  badgeText,
  type FollowedCat,
  markFollowNews,
  newsText,
  pickFollowNews,
  seenLabel,
  toggleLocal,
  withNews,
} from '../src/lib/follows';
import { translate } from '../src/i18n';

const idb = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k),
  set: async (k: string, v: unknown) => void idb.set(k, v),
}));

const f = (catId: string, fresh: number, lastSeen: string | null): FollowedCat => ({
  catId,
  followedAt: '2026-12-20T10:00:00Z',
  seenAt: '2026-12-20T10:00:00Z',
  fresh,
  lastSeen,
});

describe('takip haberleri', () => {
  const list = [f('a', 0, '2026-12-21T09:00:00Z'), f('b', 2, '2026-12-21T12:00:00Z'), f('c', 1, '2026-12-21T14:00:00Z'), f('d', 0, null)];

  it('haberi olanlar en yeni önce', () => {
    expect(withNews(list).map((x) => x.catId)).toEqual(['c', 'b']);
  });

  it('alt menü rozeti: kedi sayısı, 9 üstü "9+", haber yoksa boş', () => {
    expect(badgeText(list)).toBe('2');
    expect(badgeText([f('a', 0, null)])).toBe('');
    expect(badgeText(Array.from({ length: 12 }, (_, i) => f(String(i), 1, '2026-12-21T10:00:00Z')))).toBe('9+');
  });

  it('aynı saat için bir kez bildirilir; yeni saat gelince yeniden', () => {
    const first = pickFollowNews(list, {});
    expect(first.map((x) => x.catId)).toEqual(['c', 'b']);
    const log = markFollowNews({}, list, first);
    expect(pickFollowNews(list, log)).toEqual([]);
    // b aynı saatte bir kişi daha gördü: yeni bildirim yok
    const same = list.map((x) => (x.catId === 'b' ? { ...x, fresh: 3 } : x));
    expect(pickFollowNews(same, log)).toEqual([]);
    // b bir saat sonra yeniden görüldü
    const later = list.map((x) => (x.catId === 'b' ? { ...x, lastSeen: '2026-12-21T15:00:00Z' } : x));
    expect(pickFollowNews(later, log).map((x) => x.catId)).toEqual(['b']);
  });

  it('okunan ya da bırakılan kediler günlükten düşer', () => {
    const log = markFollowNews({}, list, withNews(list));
    const read = ackLocal(list, 'c');
    expect(Object.keys(markFollowNews(log, read, []))).toEqual(['b']);
    expect(markFollowNews(log, toggleLocal(list, 'b', false), [])).toEqual({ c: '2026-12-21T14:00:00Z' });
  });

  it('kartı açınca haber sıfırlanır', () => {
    const now = new Date('2026-12-21T16:00:00Z');
    const after = ackLocal(list, 'b', now);
    expect(after.find((x) => x.catId === 'b')).toMatchObject({ fresh: 0, seenAt: now.toISOString() });
    expect(after.find((x) => x.catId === 'c')?.fresh).toBe(1);
  });

  it('takip et / bırak listenin başına ekler, iki kez eklemez', () => {
    const on = toggleLocal(list, 'e', true);
    expect(on[0].catId).toBe('e');
    expect(toggleLocal(on, 'e', true).filter((x) => x.catId === 'e')).toHaveLength(1);
    expect(toggleLocal(on, 'e', false).some((x) => x.catId === 'e')).toBe(false);
  });
});

describe('son görülme etiketi (saate yuvarlanmış)', () => {
  const now = Date.parse('2026-12-21T16:30:00Z');
  it.each([
    ['2026-12-21T16:00:00Z', 'follow.seenHour', 1],
    ['2026-12-21T15:00:00Z', 'follow.seenHour', 1],
    ['2026-12-21T13:00:00Z', 'follow.seenHours', 3],
    ['2026-12-20T15:00:00Z', 'follow.seenYesterday', 1],
    ['2026-12-17T10:00:00Z', 'follow.seenDays', 4],
    ['2026-10-01T10:00:00Z', 'follow.seenLong', 81],
  ])('%s → %s', (iso, key, n) => {
    expect(seenLabel(iso, now)).toEqual({ key, n });
  });
});

describe('bildirim metni', () => {
  const name = (id: string) => ({ a: 'Pamuk', b: 'Şükrü', c: 'Tarçın', d: 'Duman' })[id] ?? '?';
  it('tek kedi: adıyla, kedinin kartına gider', () => {
    const t = newsText([f('a', 1, '2026-12-21T10:00:00Z')], name)!;
    expect(translate('tr', t.title[0] as never, t.title[1])).toBe('Pamuk yeniden görüldü');
    expect(translate('en', t.body[0] as never, t.body[1])).toBe('Someone just ran into them. Check how they’re doing!');
    expect(t.href).toBe('#/cat/a');
  });
  it('birden çok kedi: sayıyla, takip listesine gider; en çok 3 ad', () => {
    const t = newsText(['a', 'b', 'c', 'd'].map((id) => f(id, 2, '2026-12-21T10:00:00Z')), name)!;
    expect(translate('tr', t.title[0] as never, t.title[1])).toBe('Takip ettiğin 4 kedi yeniden görüldü');
    expect(t.body[1].names).toBe('Pamuk, Şükrü, Tarçın');
    expect(t.href).toBe('#/collection/following');
  });
  it('haber yoksa null', () => {
    expect(newsText([], name)).toBeNull();
  });
  it('İngilizce tekil/çoğul', () => {
    expect(translate('en', 'follow.newsLineMany', { n: 3, when: '2 hours ago' })).toBe('Seen again · 3 people · 2 hours ago');
    expect(translate('en', 'follow.newsLineOne', { when: 'yesterday' })).toBe('Seen again · 1 person · yesterday');
  });
});

describe('LocalStore takip (deneme modu)', () => {
  beforeEach(() => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
    idb.clear();
  });

  it('takip et, listele, bırak; yerelde haber gelmez', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const s = new LocalStore();
    await s.init();
    expect(await s.followsEnabled()).toBe(true);
    await s.setFollow('cat-1', true);
    await s.setFollow('cat-2', true);
    await s.setFollow('cat-1', true);
    expect((await s.myFollows()).map((x) => x.catId)).toEqual(['cat-2', 'cat-1']);
    expect((await s.myFollows()).every((x) => x.fresh === 0)).toBe(true);
    await s.ackFollow('cat-1');
    await s.setFollow('cat-2', false);
    expect((await s.myFollows()).map((x) => x.catId)).toEqual(['cat-1']);
  });

  it('200 sınırı', async () => {
    const { LocalStore } = await import('../src/data/localStore');
    const s = new LocalStore();
    await s.init();
    for (let i = 0; i < 200; i++) await s.setFollow(`c${i}`, true);
    await expect(s.setFollow('c200', true)).rejects.toThrow('follow_limit');
    await s.setFollow('c5', true); // zaten takip edilen: sorun yok
  });
});
