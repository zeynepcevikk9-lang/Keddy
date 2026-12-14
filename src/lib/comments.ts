// Instagram tarzı yorumların saf yardımcıları: sıralama, yanıt ağacı, göreli zaman, @ad ayrıştırma, avatar.
import type { Comment } from '../data/types';

/** Kötüye kullanım sınırları; sunucudaki 0005_comment_likes_replies.sql ile aynı sayılar. */
export const LIMITS = {
  commentsPer10Min: 15,
  commentsPerDay: 100,
  likesPer10Min: 120,
  bodyMax: 280,
} as const;

export type CommentSort = 'newest' | 'top';
export type Thread = { comment: Comment; replies: Comment[] };

const time = (c: Comment) => new Date(c.createdAt).getTime();

/**
 * Düz yorum listesini ana yorum + yanıtları biçimine getirir.
 * Ana yorumlar: en yeni ya da en çok beğenilen (eşitlikte yeni olan) önce.
 * Yanıtlar: Instagram gibi eskiden yeniye. Ana yorumu görünmeyen (silinmiş) yanıtlar gösterilmez.
 */
export function buildThreads(items: Comment[], sort: CommentSort): Thread[] {
  const tops = items.filter((c) => !c.parentId);
  const byParent = new Map<string, Comment[]>();
  for (const c of items) {
    if (!c.parentId) continue;
    const arr = byParent.get(c.parentId) ?? [];
    arr.push(c);
    byParent.set(c.parentId, arr);
  }
  tops.sort((a, b) => (sort === 'top' ? b.likeCount - a.likeCount : 0) || time(b) - time(a));
  return tops.map((c) => ({ comment: c, replies: (byParent.get(c.id) ?? []).sort((a, b) => time(a) - time(b)) }));
}

/** Instagram'daki kısa göreli zaman: şimdi, 5 dk, 2 sa, 3 g, 2 hf; bir yıldan eskiyse tarih. */
export type RelTime = { unit: 'now' | 'm' | 'h' | 'd' | 'w'; n: number } | { unit: 'date'; date: Date };
export function relativeTime(iso: string, now = Date.now()): RelTime {
  const d = new Date(iso);
  const min = Math.max(0, (now - d.getTime()) / 60_000);
  if (min < 1) return { unit: 'now', n: 0 };
  if (min < 60) return { unit: 'm', n: Math.floor(min) };
  if (min < 24 * 60) return { unit: 'h', n: Math.floor(min / 60) };
  const days = Math.floor(min / (24 * 60));
  if (days < 7) return { unit: 'd', n: days };
  if (days < 365) return { unit: 'w', n: Math.floor(days / 7) };
  return { unit: 'date', date: d };
}

/** Metni düz parçalar ve @ad etiketleri olarak böler (etiketler kalın gösterilir). */
export type Part = { text: string; mention: boolean };
const MENTION = /(^|[^\p{L}\p{N}_.])(@[\p{L}\p{N}_.]{2,30})/gu;
export function splitMentions(body: string): Part[] {
  const out: Part[] = [];
  let last = 0;
  for (const m of body.matchAll(MENTION)) {
    const start = (m.index ?? 0) + m[1].length;
    if (start > last) out.push({ text: body.slice(last, start), mention: false });
    // Cümle sonundaki nokta etikete dahil değil.
    const tag = m[2].replace(/\.+$/, '');
    out.push({ text: tag, mention: true });
    last = start + tag.length;
  }
  if (last < body.length) out.push({ text: body.slice(last), mention: false });
  return out;
}

/** Yanıt kutusuna yazılacak "@ad " öneki. Adı olmayan yazara etiket eklenmez. */
export function replyPrefix(author: string | null): string {
  if (!author) return '';
  const name = author.replace(/^@/, '').trim().replace(/\s+/g, '_');
  return name ? `@${name} ` : '';
}

/** Avatar için baş harf (Türkçe büyük harf kuralıyla: i → İ). */
export function initialOf(name: string | null): string {
  const ch = (name ?? '').replace(/^@/, '').trim().charAt(0);
  return ch ? ch.toLocaleUpperCase('tr-TR') : '?';
}

/** Kişiye her zaman aynı avatar rengini veren sıra numarası (0..count-1). */
export function avatarIndex(id: string, count = 5): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % count;
}

/** Toplam yorum sayısı (yanıtlar dahil, ana yorumu görünmeyen yanıtlar hariç). */
export function visibleCount(threads: Thread[]): number {
  return threads.reduce((n, t) => n + 1 + t.replies.length, 0);
}

/** Beğeniyi anında göstermek için yerel güncelleme. */
export function applyLike(items: Comment[], id: string, liked: boolean): Comment[] {
  return items.map((c) =>
    c.id === id && c.likedByMe !== liked ? { ...c, likedByMe: liked, likeCount: Math.max(0, c.likeCount + (liked ? 1 : -1)) } : c,
  );
}

/** Son zaman pencerelerindeki sayıya göre sınır aşıldı mı (yerel mod için). */
export function overLimit(times: number[], now: number, windows: [number, number][]): boolean {
  return windows.some(([ms, max]) => times.filter((t) => t > now - ms).length >= max);
}
