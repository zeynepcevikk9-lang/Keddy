// Popüler kediler: sunucudaki popular_cats() (0012_popular_cats.sql) ile aynı puanlama.
// Yerel (demo) modda cihazdaki yorum/beğeni/görmelerden hesaplanır; sunucu modunda sayım sunucuda yapılır.

export type PopularCat = {
  catId: string;
  comments: number; // sayılan yorum/yanıt (kişi-gün başına en çok 3)
  people: number; // yorum yazan farklı kişi
  likes: number; // yorumlara gelen beğeni (kendi yorumunu beğenmek sayılmaz)
  sightings: number; // farklı kişi-gün görmeleri
  score: number;
};

export const WEEK_DAYS = 7;
export const MONTH_DAYS = 30;
const PER_DAY_CAP = 3;

/** İstanbul günü (UTC+3, yaz saati yok). */
const istanbulDay = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 10);

export const popularScore = (p: Pick<PopularCat, 'comments' | 'people' | 'likes' | 'sightings'>) =>
  p.comments * 2 + p.people * 3 + p.likes + p.sightings * 2;

type In = {
  cats: { id: string; createdAt: string }[]; // yalnızca görünür (gizlenmemiş, katılmamış) kediler
  comments: { id: string; catId: string; userId: string; createdAt: string }[];
  likes: { commentId: string; userId: string; at: number }[];
  sightings: { catId: string; userId: string; createdAt: string }[];
};

export function rankPopular(data: In, days: number, limit: number, now = Date.now()): PopularCat[] {
  const since = now - Math.min(Math.max(days, 1), 62) * 86400_000;
  const recent = (iso: string) => new Date(iso).getTime() >= since;
  const visible = new Map(data.cats.map((c) => [c.id, c]));
  const row = new Map<string, PopularCat & { _people: Set<string>; _days: Map<string, number>; _seen: Set<string> }>();
  const get = (catId: string) => {
    let r = row.get(catId);
    if (!r) {
      r = { catId, comments: 0, people: 0, likes: 0, sightings: 0, score: 0, _people: new Set(), _days: new Map(), _seen: new Set() };
      row.set(catId, r);
    }
    return r;
  };
  const byId = new Map(data.comments.map((c) => [c.id, c]));
  for (const c of data.comments) {
    if (!visible.has(c.catId) || !recent(c.createdAt)) continue;
    const r = get(c.catId);
    const k = `${c.userId}|${istanbulDay(c.createdAt)}`;
    const n = r._days.get(k) ?? 0;
    if (n < PER_DAY_CAP) r.comments++;
    r._days.set(k, n + 1);
    r._people.add(c.userId);
  }
  for (const l of data.likes) {
    const c = byId.get(l.commentId);
    if (!c || !visible.has(c.catId) || l.at < since || l.userId === c.userId) continue;
    get(c.catId).likes++;
  }
  for (const s of data.sightings) {
    if (!visible.has(s.catId) || !recent(s.createdAt)) continue;
    get(s.catId)._seen.add(`${s.userId}|${istanbulDay(s.createdAt)}`);
  }
  const out: PopularCat[] = [...row.values()].map(({ _people, _days: _d, _seen, ...r }) => {
    const p = { ...r, people: _people.size, sightings: _seen.size };
    return { ...p, score: popularScore(p) };
  });
  return out
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || b.comments - a.comments || visible.get(b.catId)!.createdAt.localeCompare(visible.get(a.catId)!.createdAt))
    .slice(0, Math.min(Math.max(limit, 1), 20));
}
