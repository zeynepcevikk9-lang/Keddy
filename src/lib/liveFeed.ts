// "Şimdi İstanbul'da": Keşfet'teki tek satırlık canlı akış.
// Başkalarının görmeleri sunucudan yalnızca kedi + kaba zaman olarak gelir (0018_recent_activity.sql);
// yeni eklenen kediler zaten herkese açık listeden bulunur.
import type { Cat } from '../data/types';

export type RecentSighting = { catId: string; bucket: 'soon' | 'today' };
export type LiveItem = { cat: Cat; kind: 'soon' | 'today' | 'newCat' };

export const LIVE_MAX = 5;
const NEW_CAT_MS = 7 * 86400_000;
/** Sunucudaki gecikmenin aynısı: yeni eklenen kedi de yarım saat bekler. */
const DELAY_MS = 30 * 60_000;

export function liveItems(recent: RecentSighting[], cats: Cat[], userId: string, now = Date.now()): LiveItem[] {
  const byId = new Map(cats.map((c) => [c.id, c]));
  const out: LiveItem[] = [];
  const used = new Set<string>();
  const add = (cat: Cat | undefined, kind: LiveItem['kind']) => {
    if (!cat || !cat.area || used.has(cat.id) || out.length >= LIVE_MAX) return;
    used.add(cat.id);
    out.push({ cat, kind });
  };
  for (const r of recent) add(byId.get(r.catId), r.bucket);
  const fresh = cats
    .filter((c) => {
      const age = now - Date.parse(c.createdAt);
      return c.firstDiscovererId !== userId && age >= DELAY_MS && age < NEW_CAT_MS;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const c of fresh) add(c, 'newCat');
  return out;
}
