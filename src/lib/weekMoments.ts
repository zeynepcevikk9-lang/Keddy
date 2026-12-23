// "Haftanın en güzel anları": son yedi günde çekilen fotoğraflardan kısa bir seçki.
// Yalnızca kullanıcının kendi görmelerinden, cihazda hesaplanır; sunucuya ek sorgu yok.
import type { MomentId } from './moments';

type S = { id: string; catId: string; createdAt: string; photoPath: string | null; moment: MomentId | null };

export type WeekMoment = {
  sightingId: string;
  catId: string;
  photoPath: string;
  createdAt: string;
  moment: MomentId | null;
  /** Bu kediyle ilk karşılaşma mı? */
  isNew: boolean;
};

/**
 * Kedi başına en çok bir an. Önce yeni tanışılan kediler, sonra "kedi anı" seçilmiş kareler,
 * eşitlikte en yenisi seçilir; sonuç haftanın akışına göre (eskiden yeniye) sıralanır.
 */
export function weekMoments(all: S[], start: Date, end: Date, limit = 4): WeekMoment[] {
  const first = new Map<string, string>();
  for (const s of all) {
    const f = first.get(s.catId);
    if (!f || s.createdAt < f) first.set(s.catId, s.createdAt);
  }
  const from = start.getTime();
  const to = end.getTime();
  const list = all
    .filter((s): s is S & { photoPath: string } => {
      const at = Date.parse(s.createdAt);
      return !!s.photoPath && at >= from && at < to;
    })
    .map((s) => ({ s, isNew: first.get(s.catId) === s.createdAt }));
  const score = (x: (typeof list)[number]) => (x.isNew ? 2 : 0) + (x.s.moment ? 1 : 0);
  list.sort((a, b) => score(b) - score(a) || b.s.createdAt.localeCompare(a.s.createdAt));
  const seen = new Set<string>();
  const out: WeekMoment[] = [];
  for (const { s, isNew } of list) {
    if (out.length >= limit) break;
    if (seen.has(s.catId)) continue;
    seen.add(s.catId);
    out.push({ sightingId: s.id, catId: s.catId, photoPath: s.photoPath, createdAt: s.createdAt, moment: s.moment, isNew });
  }
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
