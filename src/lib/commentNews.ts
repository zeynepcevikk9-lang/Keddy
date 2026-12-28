// Yorum haberleri: başkası yorumumu beğendi ya da yanıtladı (sunucu: 0022_comment_events.sql).
// Saf kararlar (test edilir); şeridi NotifyAgent gösterir.

export type CommentEvent = { kind: 'like' | 'reply'; catId: string; catName: string; by: string | null; at: string };

/** Uygulama açıkken bu aralıkla bakılır. */
export const COMMENT_NEWS_POLL_MS = 3 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** En son hangi ana kadar gösterildi; aynı telefonu kullanan iki hesap karışmasın diye hesaba özel. */
export const commentNewsKey = (userId: string) => `keddy.commentNews.${userId}`;

/** Hiç bakılmadıysa son bir hafta. */
export function commentNewsSince(saved: string | null, now = new Date()): string {
  return saved && !Number.isNaN(Date.parse(saved)) ? saved : new Date(now.getTime() - 7 * DAY).toISOString();
}

type Line = [key: string, vars?: Record<string, string | number>];
export type CommentNews = { title: Line; body: Line; href: string; seenAt: string };

/**
 * Tek şerit metni: biriken haberler tek cümlede toplanır. En yeni olay önce gelmeli.
 * Dokununca en yeni yanıtın (yanıt yoksa en yeni beğeninin) kedisi haritada yorumlarıyla açılır.
 */
export function commentNews(events: CommentEvent[], someone: string): CommentNews | null {
  if (!events.length) return null;
  const replies = events.filter((e) => e.kind === 'reply');
  const likes = events.length - replies.length;
  const top = replies[0] ?? events[0];
  const one = events.length === 1;
  const title: Line = one
    ? [top.kind === 'reply' ? 'cnews.reply' : 'cnews.like', { who: top.by ?? someone }]
    : !likes
      ? ['cnews.replies', { n: replies.length }]
      : !replies.length
        ? ['cnews.likes', { n: likes }]
        : ['cnews.both', { r: replies.length, l: likes }];
  const cats = new Set(events.map((e) => e.catId)).size;
  const body: Line = cats === 1 ? ['cnews.onCat', { name: top.catName }] : ['cnews.onCats', { name: top.catName, n: cats - 1 }];
  return { title, body, href: `#/map/cat-${top.catId}`, seenAt: events[0].at };
}
