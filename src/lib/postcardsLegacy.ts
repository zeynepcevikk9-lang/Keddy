// Eski kartpostal kuralı (2026 sonuna kadar): ilçenin dört "kedi anı", dört farklı kediyle, en az iki farklı günde.
// Yalnızca o günlerde kazanılmış kartpostallar geri alınmasın diye durur; sonraki görmeler buraya sayılmaz.
import type { District } from '../data/istanbulDistricts';
import { istanbulDay, type MomentId } from './moments';
import type { MomentSighting } from './postcards';

/** Yeni kurala geçiş (İstanbul saatiyle 1 Ocak 2027). */
export const LEGACY_UNTIL = '2026-12-31T21:00:00.000Z';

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

/** Kartpostal eski kuralla açıldıysa açıldığı an, değilse null. */
export function legacyUnlockedAt<S extends MomentSighting>(district: District, sightings: S[]): string | null {
  const until = Date.parse(LEGACY_UNTIL);
  const sorted = sightings
    .filter((s) => s.district === district.id && s.moment && district.moments.includes(s.moment) && Date.parse(s.createdAt) < until)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const open = (n: number) => {
    const b = evaluate(district, sorted.slice(0, n));
    return b.matched === district.moments.length && b.twoDays;
  };
  if (!sorted.length || !open(sorted.length)) return null;
  // Görme eklemek açık kartı kapatamaz (tekdüze): zaman sırasındaki ilk "açık" önek ikili aramayla bulunur.
  let lo = 1;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (open(mid)) hi = mid;
    else lo = mid + 1;
  }
  return sorted[lo - 1].createdAt;
}
