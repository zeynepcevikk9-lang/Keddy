// İlçe kartpostalları: bir ilçenin kartpostalı, o ilçenin "kedi anları" listesini tamamlayınca açılır.
// Kurallar (hileye karşı):
//   * bir görme tek bir an taşır (sightings.moment),
//   * her an FARKLI bir kediyle tamamlanmalı (aynı kedi iki anı dolduramaz),
//   * anlar en az İKİ FARKLI GÜNDE (İstanbul saati) yakalanmış olmalı,
//   * görmenin ilçesi ve zamanı sunucuda yazılır (sightings.district, created_at = now()),
//     30 dakika kuralı ve günlük sınırlar aynen geçerli (0005).
// Her şey kullanıcının kendi görmelerinden hesaplanır; ayrıca "açıldı" kaydı tutulmaz.

import { DISTRICTS, type District, districtById } from '../data/istanbulDistricts';
import { istanbulDay, type MomentId } from './moments';

export type MomentSighting = {
  id: string;
  catId: string;
  createdAt: string;
  moment: MomentId | null;
  district: string | null;
};

export type PostcardSlot<S extends MomentSighting = MomentSighting> = { moment: MomentId; sighting: S | null };

export type PostcardProgress<S extends MomentSighting = MomentSighting> = {
  district: District;
  /** Her an için en iyi eşleşmede kullanılan görme (yoksa null). */
  slots: PostcardSlot<S>[];
  done: number;
  total: number;
  /** Bütün anlar var ama hepsi aynı gün: bir başka gün daha gerekiyor. */
  needsAnotherDay: boolean;
  unlocked: boolean;
  /** Kartpostalın açıldığı an (açan son görmenin zamanı). */
  unlockedAt: string | null;
  /** Bu ilçede listeye uyan en az bir an yakalandı mı? */
  started: boolean;
};

/** Bir an için en çok bu kadar farklı kedi denenir (arama küçük kalsın; yalnızca eksik sonuç verebilir, fazla değil). */
const CATS_PER_MOMENT = 6;

type Cand<S> = { s: S; cat: string; day: string };

/**
 * Bir anın aday görmeleri: kedi başına en erken görme ve (varsa) başka bir günden en erken görme.
 * Yalnızca kedi kimliği ve gün önemli olduğu için bu iki görme her geçerli eşleşmeyi temsil etmeye yeter.
 */
function candidates<S extends MomentSighting>(list: S[]): Cand<S>[] {
  const byCat = new Map<string, Cand<S>[]>();
  for (const s of [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const day = istanbulDay(s.createdAt);
    const arr = byCat.get(s.catId) ?? [];
    if (arr.length === 0 || (arr.length === 1 && arr[0].day !== day)) arr.push({ s, cat: s.catId, day });
    byCat.set(s.catId, arr);
  }
  const cats = [...byCat.values()].sort((a, b) => b.length - a.length || a[0].s.createdAt.localeCompare(b[0].s.createdAt));
  return cats.slice(0, CATS_PER_MOMENT).flat();
}

type Best<S> = { pick: (Cand<S> | null)[]; matched: number; twoDays: boolean; last: string };

/** En iyi eşleşme: önce en çok an, sonra iki gün kuralı, sonra en erken tamamlanma. */
function bestAssignment<S extends MomentSighting>(moments: MomentId[], pool: Map<MomentId, Cand<S>[]>): Best<S> {
  let best: Best<S> = { pick: moments.map(() => null), matched: 0, twoDays: false, last: '' };
  const pick: (Cand<S> | null)[] = [];
  const usedCats = new Set<string>();
  const better = (b: Best<S>) =>
    b.matched !== best.matched ? b.matched > best.matched : b.twoDays !== best.twoDays ? b.twoDays : best.last !== '' && b.last < best.last;
  const walk = (i: number) => {
    if (i === moments.length) {
      const used = pick.filter((x): x is Cand<S> => !!x);
      const cand: Best<S> = {
        pick: [...pick],
        matched: used.length,
        twoDays: new Set(used.map((x) => x.day)).size >= 2,
        last: used.reduce((m, x) => (x.s.createdAt > m ? x.s.createdAt : m), ''),
      };
      if (better(cand)) best = cand;
      return;
    }
    for (const c of pool.get(moments[i]) ?? []) {
      if (usedCats.has(c.cat)) continue;
      usedCats.add(c.cat);
      pick.push(c);
      walk(i + 1);
      pick.pop();
      usedCats.delete(c.cat);
    }
    pick.push(null);
    walk(i + 1);
    pick.pop();
  };
  walk(0);
  return best;
}

function evaluate<S extends MomentSighting>(district: District, sightings: S[]) {
  const pool = new Map<MomentId, Cand<S>[]>();
  for (const m of district.moments) pool.set(m, candidates(sightings.filter((s) => s.moment === m)));
  return bestAssignment(district.moments, pool);
}

/** Bir ilçenin kartpostal durumu. `sightings` kullanıcının bütün görmeleri olabilir; ilçeye göre süzülür. */
export function postcardProgress<S extends MomentSighting>(district: District, sightings: S[]): PostcardProgress<S> {
  const mine = sightings.filter((s) => s.district === district.id && s.moment && district.moments.includes(s.moment));
  const best = evaluate(district, mine);
  const total = district.moments.length;
  const unlocked = best.matched === total && best.twoDays;
  let unlockedAt: string | null = null;
  if (unlocked) {
    // Açılış anı: listeyi tamamlayan en erken görme. Görme eklemek açık kartı kapatamaz (tekdüze),
    // bu yüzden zaman sırasındaki ilk "açık" önek ikili aramayla bulunur.
    const sorted = [...mine].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let lo = 1;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const b = evaluate(district, sorted.slice(0, mid));
      if (b.matched === total && b.twoDays) hi = mid;
      else lo = mid + 1;
    }
    unlockedAt = sorted[lo - 1].createdAt;
  }
  return {
    district,
    slots: district.moments.map((moment, i) => ({ moment, sighting: best.pick[i]?.s ?? null })),
    done: best.matched,
    total,
    needsAnotherDay: best.matched === total && !best.twoDays,
    unlocked,
    unlockedAt,
    started: mine.length > 0,
  };
}

/** Bütün ilçelerin kartpostal durumu (veri sırasıyla). */
export function allPostcards<S extends MomentSighting>(sightings: S[]): PostcardProgress<S>[] {
  const byDistrict = new Map<string, S[]>();
  for (const s of sightings) {
    if (!s.district || !s.moment) continue;
    byDistrict.set(s.district, [...(byDistrict.get(s.district) ?? []), s]);
  }
  return DISTRICTS.map((dist) => postcardProgress(dist, byDistrict.get(dist.id) ?? []));
}

/** Albüm sırası: açılanlar (yeniden eskiye), yoldakiler (ilerlemeye göre), sonra kilitliler (alfabe). */
export function albumOrder<S extends MomentSighting>(cards: PostcardProgress<S>[]): PostcardProgress<S>[] {
  const rank = (p: PostcardProgress<S>) => (p.unlocked ? 0 : p.started ? 1 : 2);
  return [...cards].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.unlocked && b.unlocked ? (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? '') : 0) ||
      b.done / b.total - a.done / a.total ||
      a.district.name.localeCompare(b.district.name, 'tr'),
  );
}

/**
 * Bir görmenin kartpostala katkısı (kedi kartında gösterilir):
 *   'counted'  : bu görme ilçenin listesinde bir anı dolduruyor,
 *   'catUsed'  : aynı kedi bu ilçede zaten başka bir anı dolduruyor (her an farklı kedi),
 *   'extra'    : bu an başka bir kediyle zaten dolu,
 *   'offList'  : bu an bu ilçenin listesinde yok.
 */
export type Contribution = 'counted' | 'catUsed' | 'extra' | 'offList';

export function sightingContribution<S extends MomentSighting>(s: S, progress: PostcardProgress<S> | undefined): Contribution {
  if (!progress || !s.moment || !progress.district.moments.includes(s.moment)) return 'offList';
  const slot = progress.slots.find((x) => x.moment === s.moment);
  if (slot?.sighting?.catId === s.catId) return 'counted';
  if (progress.slots.some((x) => x.sighting?.catId === s.catId)) return 'catUsed';
  return 'extra';
}

/** Bir ilçede henüz doldurulmamış anlar. */
export function missingMoments(p: PostcardProgress): MomentId[] {
  return p.slots.filter((x) => !x.sighting).map((x) => x.moment);
}

export { districtById };
