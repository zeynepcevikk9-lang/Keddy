import { describe, expect, it } from 'vitest';
import { buildGallery, coverOnly, istanbulDay, PER_PERSON, step, type GalleryShot } from '../src/lib/gallery';
import { galleryEn, galleryTr } from '../src/locales/gallery';
import { PRIVACY } from '../src/data/legal';
import { ruleError } from '../src/lib/matching';
import { singularEn } from '../src/i18n';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const shot = (id: string, userId: string, h: number, extra: Partial<GalleryShot> = {}): GalleryShot => ({ id, userId, photoPath: `${userId}/${id}.jpg`, createdAt: ago(h), ...extra });

// supabase/tests/90_cat_gallery.sql ile aynı senaryo (sunucu kuralının istemci aynısı)
const shots = [
  shot('kapak', 'A', 240),
  ...[1, 2, 3, 4, 5].map((i) => shot(`a${i}`, 'A', 240 - i * 24)),
  shot('b1', 'B', 72),
  shot('b2', 'B', 48),
  shot('c1', 'C', 24),
  { id: 'd1', userId: 'D', photoPath: null, createdAt: ago(1) },
];

describe('buildGallery (0015_cat_gallery.sql ile aynı seçim)', () => {
  it('kapak önce, sonra en yeniler; kişi başı en çok 4; fotoğrafsız görme yok', () => {
    const g = buildGallery('A/kapak.jpg', shots, 'D');
    expect(g).toHaveLength(7);
    expect(g[0]).toMatchObject({ path: 'A/kapak.jpg', cover: true });
    expect(g[1].path).toBe('C/c1.jpg');
    expect(g.filter((p) => p.path.startsWith('A/'))).toHaveLength(PER_PERSON);
    expect(g.some((p) => p.mine)).toBe(false);
  });

  it('kendi fotoğrafların 4 sınırına takılmaz, gizliler yalnızca sana görünür', () => {
    expect(buildGallery('A/kapak.jpg', shots, 'A').filter((p) => p.mine)).toHaveLength(6);
    const hiddenB = shots.map((s) => (s.id === 'b2' ? { ...s, hidden: true } : s));
    expect(buildGallery('A/kapak.jpg', hiddenB, 'D').some((p) => p.path === 'B/b2.jpg')).toBe(false);
    const forB = buildGallery('A/kapak.jpg', hiddenB, 'B');
    expect(forB.find((p) => p.path === 'B/b2.jpg')).toMatchObject({ mine: true, hidden: true });
  });

  it('3 bildirimde başkalarına kalkar; gizlenmiş kapak yine görünür', () => {
    const reported = shots.map((s) => (s.id === 'c1' ? { ...s, reports: 3 } : s));
    expect(buildGallery('A/kapak.jpg', reported, 'D').some((p) => p.path === 'C/c1.jpg')).toBe(false);
    expect(buildGallery('A/kapak.jpg', reported, 'C').some((p) => p.path === 'C/c1.jpg')).toBe(true);
    const hiddenCover = shots.map((s) => (s.id === 'kapak' ? { ...s, hidden: true } : s));
    expect(buildGallery('A/kapak.jpg', hiddenCover, 'D')[0].cover).toBe(true);
  });

  it('bir görmeye bağlı olmayan kapak da ilk karede; sınır uygulanır', () => {
    const g = buildGallery('eski/kapak.jpg', shots, 'D');
    expect(g[0]).toMatchObject({ id: null, path: 'eski/kapak.jpg', cover: true, day: null });
    expect(buildGallery('A/kapak.jpg', shots, 'D', 2)).toHaveLength(2);
    expect(buildGallery(null, [], 'D')).toEqual([]);
  });

  it('gün İstanbul saatine göre; saat ve kişi kimliği dönmez', () => {
    expect(istanbulDay('2026-12-20T22:30:00Z')).toBe('2026-12-21');
    const [first] = buildGallery(null, [shot('x', 'B', 1)], 'D');
    expect(Object.keys(first).sort()).toEqual(['cover', 'day', 'hidden', 'id', 'mine', 'path']);
  });

  it('sunucuda galeri yokken yalnızca kapak', () => {
    expect(coverOnly('A/kapak.jpg')).toEqual([{ id: null, path: 'A/kapak.jpg', day: null, mine: false, cover: true, hidden: false }]);
    expect(coverOnly(null)).toEqual([]);
  });

  it('gezinme uçlardan dönmez', () => {
    expect(step(0, -1, 5)).toBe(0);
    expect(step(4, 1, 5)).toBe(4);
    expect(step(2, 1, 5)).toBe(3);
    expect(step(3, 0, 0)).toBe(0);
  });
});

describe('galeri metinleri', () => {
  it('Türkçe ve İngilizce aynı anahtarlar, boş metin yok', () => {
    expect(Object.keys(galleryEn).sort()).toEqual(Object.keys(galleryTr).sort());
    for (const v of [...Object.values(galleryTr), ...Object.values(galleryEn)]) expect(v.trim().length).toBeGreaterThan(0);
  });
  it('İngilizcede "1 photos" olmaz', () => {
    expect(singularEn(galleryEn['gal.photos'].replace('{n}', '1'))).toBe('1 photo');
  });
  it('gizlilik metni galeriyi, gizlemeyi ve bildirmeyi anlatır (iki dilde)', () => {
    const all = PRIVACY.sections.flatMap((s) => s.body);
    expect(all.some((b) => /galeri/i.test(b.tr) && /gizle/i.test(b.tr) && /gün/.test(b.tr))).toBe(true);
    expect(all.some((b) => /gallery/i.test(b.en) && /hide/i.test(b.en) && /day/.test(b.en))).toBe(true);
    expect(all.some((b) => /bildir/.test(b.tr) && /galeri/.test(b.tr))).toBe(true);
  });
  it('sahibi olmayan işlemler kural hatası olarak çevrilir', () => {
    expect(ruleError(new Error('keddy:not_yours'))).toBe('not_yours');
  });
});
