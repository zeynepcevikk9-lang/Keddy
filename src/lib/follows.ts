// Kedi takibi: saf kararlar (test edilir). Sunucu yalnızca sayı ve saate yuvarlanmış zaman verir (0014_cat_follows.sql).

export type FollowedCat = {
  catId: string;
  followedAt: string;
  /** Kullanıcının bu kedinin haberine en son baktığı an (kartı açınca güncellenir). */
  seenAt: string;
  /** Son bakıştan sonra kediyi gören ya da "Şu an burada" diyen farklı kişi sayısı (kendisi hariç). */
  fresh: number;
  /** Başka birinin en son gördüğü saat (saate yuvarlanmış); hiç görülmediyse null. */
  lastSeen: string | null;
};

export const FOLLOW_LIMIT = 200;
/** Uygulama açıkken haberleri bu aralıkla yeniler. */
export const FOLLOW_POLL_MS = 3 * 60 * 1000;

/** Haberi olan (yeniden görülmüş) takip edilen kediler, en yeni önce. */
export function withNews(list: FollowedCat[]): FollowedCat[] {
  return list.filter((f) => f.fresh > 0).sort((a, b) => (b.lastSeen ?? '').localeCompare(a.lastSeen ?? ''));
}

/** Alt menü rozetindeki sayı: haberi olan kedi sayısı (9'dan fazlası "9+"). */
export function badgeText(list: FollowedCat[]): string {
  const n = withNews(list).length;
  return n === 0 ? '' : n > 9 ? '9+' : String(n);
}

/** Hangi haberler için zaten bildirim gösterildi: kedi → bildirildiği "son görülme" saati. */
export type FollowLog = Record<string, string>;

/**
 * Bildirilecek kediler: haberi var ve bu "son görülme" saati için henüz bildirilmedi.
 * Aynı saatte gelen yeni görmeler ikinci bir bildirim üretmez (sunucu saate yuvarlar).
 */
export function pickFollowNews(list: FollowedCat[], log: FollowLog): FollowedCat[] {
  return withNews(list).filter((f) => f.lastSeen && log[f.catId] !== f.lastSeen);
}

/** Bildirilenleri işaretler; artık takip edilmeyen ya da haberi okunmuş kedileri günlükten atar. */
export function markFollowNews(log: FollowLog, list: FollowedCat[], notified: FollowedCat[]): FollowLog {
  const next: FollowLog = {};
  for (const f of withNews(list)) if (log[f.catId]) next[f.catId] = log[f.catId];
  for (const f of notified) if (f.lastSeen) next[f.catId] = f.lastSeen;
  return next;
}

/** Kartı açınca haber okunmuş sayılır (sunucu da aynısını yazar). */
export function ackLocal(list: FollowedCat[], catId: string, now = new Date()): FollowedCat[] {
  return list.map((f) => (f.catId === catId ? { ...f, fresh: 0, seenAt: now.toISOString() } : f));
}

export function toggleLocal(list: FollowedCat[], catId: string, on: boolean, now = new Date()): FollowedCat[] {
  if (on && list.some((f) => f.catId === catId)) return list;
  const rest = list.filter((f) => f.catId !== catId);
  if (!on) return rest;
  const at = now.toISOString();
  return [{ catId, followedAt: at, seenAt: at, fresh: 0, lastSeen: null }, ...rest];
}

/** "Son görülme" etiketi. Zaman saate yuvarlandığı için dakika gösterilmez. */
export type SeenLabel = { key: 'follow.seenHour' | 'follow.seenHours' | 'follow.seenYesterday' | 'follow.seenDays' | 'follow.seenLong'; n: number };
export function seenLabel(iso: string, now = Date.now()): SeenLabel {
  const h = Math.max(0, (now - new Date(iso).getTime()) / 3_600_000);
  if (h < 2) return { key: 'follow.seenHour', n: 1 };
  if (h < 24) return { key: 'follow.seenHours', n: Math.floor(h) };
  const d = Math.floor(h / 24);
  if (d < 2) return { key: 'follow.seenYesterday', n: 1 };
  if (d < 30) return { key: 'follow.seenDays', n: d };
  return { key: 'follow.seenLong', n: d };
}

/** Bildirim metni anahtarları: tek kedi için adıyla, birden çok için sayıyla. */
export function newsText(news: FollowedCat[], nameOf: (id: string) => string): { title: [string, Record<string, string | number>]; body: [string, Record<string, string | number>]; href: string } | null {
  if (news.length === 0) return null;
  if (news.length === 1) {
    const f = news[0];
    return {
      title: ['follow.newsTitle', { name: nameOf(f.catId) }],
      body: [f.fresh > 1 ? 'follow.newsBodyMany' : 'follow.newsBodyOne', { n: f.fresh }],
      href: `#/cat/${f.catId}`,
    };
  }
  return { title: ['follow.newsTitleMany', { n: news.length }], body: ['follow.newsBodyList', { names: news.slice(0, 3).map((f) => nameOf(f.catId)).join(', ') }], href: '#/collection/following' };
}
