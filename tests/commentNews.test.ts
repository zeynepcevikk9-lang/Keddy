import { describe, expect, it } from 'vitest';
import { type CommentEvent, commentNews, commentNewsSince } from '../src/lib/commentNews';

const ev = (kind: 'like' | 'reply', catId: string, at: string, by: string | null = '@bora'): CommentEvent => ({ kind, catId, catName: `Kedi ${catId}`, by, at });

describe('yorum haberleri', () => {
  it('haber yoksa şerit yok', () => expect(commentNews([], 'Biri')).toBeNull());
  it('tek yanıt ve tek beğeni kimden geldiğini söyler', () => {
    expect(commentNews([ev('reply', '1', 'b')], 'Biri')).toMatchObject({ title: ['cnews.reply', { who: '@bora' }], body: ['cnews.onCat', { name: 'Kedi 1' }], href: '#/map/cat-1' });
    expect(commentNews([ev('like', '1', 'b', null)], 'Biri')?.title).toEqual(['cnews.like', { who: 'Biri' }]);
  });
  it('birikenleri toplar, yanıtın kedisini açar, en yeni ana kadar okunmuş sayar', () => {
    const n = commentNews([ev('like', '2', 'c'), ev('reply', '1', 'b'), ev('like', '1', 'a')], 'Biri');
    expect(n).toMatchObject({ title: ['cnews.both', { r: 1, l: 2 }], body: ['cnews.onCats', { name: 'Kedi 1', n: 1 }], href: '#/map/cat-1', seenAt: 'c' });
  });
  it('hiç bakılmadıysa son bir hafta', () => {
    expect(commentNewsSince(null, new Date('2026-12-28T00:00:00Z'))).toBe('2026-12-21T00:00:00.000Z');
    expect(commentNewsSince('2026-12-27T10:00:00.123456+00:00')).toBe('2026-12-27T10:00:00.123456+00:00');
  });
});
