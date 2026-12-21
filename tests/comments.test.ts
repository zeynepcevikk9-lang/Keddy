import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Comment } from '../src/data/types';
import {
  LIMITS,
  applyLike,
  avatarIndex,
  buildThreads,
  initialOf,
  overLimit,
  relativeTime,
  replyPrefix,
  splitMentions,
  visibleCount,
} from '../src/lib/comments';

// LocalStore fotoğrafları IndexedDB'ye yazar; testte bellekte tutulur.
const idb = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k),
  set: async (k: string, v: unknown) => void idb.set(k, v),
}));

const mk = (id: string, over: Partial<Comment> = {}): Comment => ({
  id,
  catId: 'cat',
  userId: 'u1',
  authorNickname: '@ayse',
  body: id,
  tags: [],
  createdAt: '2026-12-14T10:00:00Z',
  photoPath: null,
  parentId: null,
  likeCount: 0,
  likedByMe: false,
  ...over,
});

describe('yanıt ağacı ve sıralama', () => {
  const items = [
    mk('a', { createdAt: '2026-12-14T08:00:00Z', likeCount: 5 }),
    mk('b', { createdAt: '2026-12-14T09:00:00Z', likeCount: 1 }),
    mk('c', { createdAt: '2026-12-14T07:00:00Z', likeCount: 5 }),
    mk('r2', { parentId: 'a', createdAt: '2026-12-14T09:30:00Z' }),
    mk('r1', { parentId: 'a', createdAt: '2026-12-14T08:30:00Z' }),
    mk('orphan', { parentId: 'silinmis' }),
  ];
  it('en yeni önce', () => {
    expect(buildThreads(items, 'newest').map((t) => t.comment.id)).toEqual(['b', 'a', 'c']);
  });
  it('en beğenilen önce, eşitlikte yeni olan', () => {
    expect(buildThreads(items, 'top').map((t) => t.comment.id)).toEqual(['a', 'c', 'b']);
  });
  it('yanıtlar ana yorumun altında, eskiden yeniye', () => {
    const a = buildThreads(items, 'newest').find((t) => t.comment.id === 'a')!;
    expect(a.replies.map((r) => r.id)).toEqual(['r1', 'r2']);
  });
  it('ana yorumu olmayan yanıt sayılmaz', () => {
    expect(visibleCount(buildThreads(items, 'newest'))).toBe(5);
  });
});

describe('göreli zaman (Instagram kısaltmaları)', () => {
  const now = new Date('2026-12-14T12:00:00Z').getTime();
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  it('şimdi, dakika, saat, gün, hafta', () => {
    expect(relativeTime(ago(0.5), now)).toEqual({ unit: 'now', n: 0 });
    expect(relativeTime(ago(5), now)).toEqual({ unit: 'm', n: 5 });
    expect(relativeTime(ago(125), now)).toEqual({ unit: 'h', n: 2 });
    expect(relativeTime(ago(3 * 1440 + 10), now)).toEqual({ unit: 'd', n: 3 });
    expect(relativeTime(ago(15 * 1440), now)).toEqual({ unit: 'w', n: 2 });
    expect(relativeTime(ago(400 * 1440), now).unit).toBe('date');
  });
  it('saat farkından gelen gelecek zaman "şimdi" sayılır', () => {
    expect(relativeTime(new Date(now + 30_000).toISOString(), now).unit).toBe('now');
  });
});

describe('@ad etiketleri', () => {
  it('etiketleri ayırır, e-postayı etiket saymaz', () => {
    expect(splitMentions('@ayse çok tatlı, bak @mehmet.')).toEqual([
      { text: '@ayse', mention: true },
      { text: ' çok tatlı, bak ', mention: false },
      { text: '@mehmet', mention: true },
      { text: '.', mention: false },
    ]);
    expect(splitMentions('a@b.com').every((p) => !p.mention)).toBe(true);
  });
  it('Türkçe harfli adlar', () => {
    expect(splitMentions('@çiğdem_ş selam')[0]).toEqual({ text: '@çiğdem_ş', mention: true });
  });
  it('metin parçaları birleşince aynı metni verir', () => {
    const s = 'merhaba @a1 ve @b_2! nasılsın';
    expect(splitMentions(s).map((p) => p.text).join('')).toBe(s);
  });
  it('yanıt öneki', () => {
    expect(replyPrefix('@ayse')).toBe('@ayse ');
    expect(replyPrefix('Ayşe Yılmaz')).toBe('@Ayşe_Yılmaz ');
    expect(replyPrefix(null)).toBe('');
  });
});

describe('avatar', () => {
  it('baş harf Türkçe büyük harf', () => {
    expect(initialOf('@irem')).toBe('İ');
    expect(initialOf(null)).toBe('?');
  });
  it('aynı kişi hep aynı renk, aralık içinde', () => {
    expect(avatarIndex('abc')).toBe(avatarIndex('abc'));
    for (const id of ['a', 'bb', crypto.randomUUID()]) expect(avatarIndex(id)).toBeGreaterThanOrEqual(0);
    expect(new Set(Array.from({ length: 50 }, (_, i) => avatarIndex(`u${i}`))).size).toBeGreaterThan(1);
  });
});

describe('beğeni ve sınır yardımcıları', () => {
  it('beğeni sayısı tek tek değişir, iki kez beğenme sayılmaz', () => {
    let items = [mk('a', { likeCount: 2 })];
    items = applyLike(items, 'a', true);
    expect(items[0]).toMatchObject({ likeCount: 3, likedByMe: true });
    items = applyLike(items, 'a', true);
    expect(items[0].likeCount).toBe(3);
    items = applyLike(items, 'a', false);
    expect(items[0]).toMatchObject({ likeCount: 2, likedByMe: false });
  });
  it('zaman penceresi sınırı', () => {
    const now = 1_000_000;
    expect(overLimit([now - 1, now - 2], now, [[10, 2]])).toBe(true);
    expect(overLimit([now - 20, now - 30], now, [[10, 2]])).toBe(false);
  });
});

describe('LocalStore yorumları (deneme modu)', () => {
  beforeEach(() => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
    idb.clear();
  });

  async function setup() {
    const { LocalStore } = await import('../src/data/localStore');
    const s = new LocalStore();
    await s.init();
    const { cat } = await s.createCat({ name: 'Pamuk', area: 'Galata', lat: 41.02, lng: 28.97, photo: new Blob(['x']) });
    return { s, cat };
  }

  it('yorum, yanıt, beğeni ve silme', async () => {
    const { s, cat } = await setup();
    expect(await s.commentSocialEnabled()).toBe(true);
    await s.addComment(cat.id, 'Bugün çok mutlu', ['here_now']);
    const [top] = await s.listComments(cat.id);
    expect(top).toMatchObject({ body: 'Bugün çok mutlu', parentId: null, likeCount: 0, likedByMe: false });

    await s.addComment(cat.id, '@ben katılıyorum', [], null, top.id);
    const list = await s.listComments(cat.id);
    expect(list.find((c) => c.parentId === top.id)?.body).toBe('@ben katılıyorum');

    await s.setCommentLike(top.id, true);
    await s.setCommentLike(top.id, true); // tekil beğeni
    expect((await s.listComments(cat.id)).find((c) => c.id === top.id)).toMatchObject({ likeCount: 1, likedByMe: true });
    await s.setCommentLike(top.id, false);
    expect((await s.listComments(cat.id)).find((c) => c.id === top.id)?.likeCount).toBe(0);

    await s.deleteComment(top); // yanıtlarıyla birlikte
    expect(await s.listComments(cat.id)).toEqual([]);
  });

  it('yanıta yanıt verilmez (tek seviye), başka kediye bağlanmaz', async () => {
    const { s, cat } = await setup();
    await s.addComment(cat.id, 'ana', []);
    const [top] = await s.listComments(cat.id);
    await s.addComment(cat.id, 'yanıt', [], null, top.id);
    const reply = (await s.listComments(cat.id)).find((c) => c.parentId)!;
    await expect(s.addComment(cat.id, 'derin', [], null, reply.id)).rejects.toThrow('reply_depth');
    await expect(s.addComment('baska-kedi', 'x', [], null, top.id)).rejects.toThrow();
  });

  it('olmayan kediye ve boş yorum yazılmaz', async () => {
    const { s, cat } = await setup();
    await expect(s.addComment('olmayan-kedi', 'merhaba', [])).rejects.toThrow('not_found');
    await expect(s.addComment(cat.id, '   ', [])).rejects.toThrow('empty');
  });

  it('kötüye kullanım sınırı: 10 dakikada en çok 15 yorum', async () => {
    const { s, cat } = await setup();
    for (let i = 0; i < LIMITS.commentsPer10Min; i++) await s.addComment(cat.id, `y${i}`, []);
    await expect(s.addComment(cat.id, 'fazla', [])).rejects.toThrow('rate_limited');
  });

  it('fotoğraflı yorum cihazda saklanır', async () => {
    const { s, cat } = await setup();
    expect(await s.commentPhotosEnabled()).toBe(true);
    await s.addComment(cat.id, '', [], new Blob(['jpg'], { type: 'image/jpeg' }));
    const [c] = await s.listComments(cat.id);
    expect(c.photoPath).toMatch(/^local\/cphoto\/.+\.jpg$/);
    expect(idb.has(c.photoPath!)).toBe(true);
  });
});
