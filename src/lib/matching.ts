// "Bu kedi daha önce kaydedildi mi?" sorusunun yardımcıları.
//
// Fotoğraftan kedi tanımak güvenilir değil (binlerce tekir birbirine benzer), bu yüzden eşleştirme
// üç ipucuyla yapılır ve son kararı her zaman insan verir:
//   1. Konum: yalnızca yakındaki (~350 m) kediler aday olur.
//   2. Renk/desen etiketi: aynı tüylü kediler öne çıkar, belirgin şekilde farklı olanlar elenir.
//   3. Fotoğraf: kullanıcı adayların fotoğrafına bakıp "Bu o" der ya da yeni kedi ekler.
// Yanlışlıkla açılan çift kayıtlar topluluk bildirimiyle birleştirilir (0005_cat_matching.sql).
import { distanceMeters, type LatLng, MATCH_RADIUS_M, snapToCell } from './geo';

export const COATS = ['tabby', 'black', 'white', 'ginger', 'grey', 'blackWhite', 'calico', 'tortie', 'cream', 'other'] as const;
export type Coat = (typeof COATS)[number];

export function isCoat(v: unknown): v is Coat {
  return typeof v === 'string' && (COATS as readonly string[]).includes(v);
}

/** Aynı kediyi kısa sürede tekrar kaydetmek seviye/görev puanı getirmesin diye bekleme süresi. Sunucuyla aynı. */
export const SIGHTING_COOLDOWN_MS = 30 * 60 * 1000;
/** Çift kayıt ya da "kedi değil" kararı için gereken farklı (hesaplı) bildiren sayısı. Sunucuyla aynı. */
export const REPORT_THRESHOLD = 3;
/** Birleştirilecek iki kedi en çok bu kadar uzak olabilir. Sunucuyla aynı. */
export const MERGE_RADIUS_M = 600;

export type MatchCat = { id: string; lat: number; lng: number; coat?: Coat | null };
export type Candidate<C extends MatchCat> = { cat: C; distance: number; coatMatch: 'same' | 'unknown' | 'different'; mine: boolean };

/**
 * Yakındaki aday kediler, en olası olan önce:
 * aynı renk > rengi bilinmeyen > farklı renk; sonra kullanıcının tanıdığı kediler; sonra mesafe.
 * Renk seçildiyse farklı renkteki kediler yalnızca `includeDifferent` ile gösterilir
 * (kullanıcı renk etiketinde yanılmış olabilir).
 */
export function rankCandidates<C extends MatchCat>(
  cats: C[],
  pos: LatLng,
  opts: { coat?: Coat | null; seen?: Set<string>; radius?: number; includeDifferent?: boolean } = {},
): Candidate<C>[] {
  const p = snapToCell(pos);
  const radius = opts.radius ?? MATCH_RADIUS_M;
  const coatRank = { same: 0, unknown: 1, different: 2 } as const;
  return cats
    .map((cat) => {
      const coatMatch: Candidate<C>['coatMatch'] = !opts.coat || !cat.coat ? 'unknown' : cat.coat === opts.coat ? 'same' : 'different';
      return { cat, distance: distanceMeters(p, cat), coatMatch, mine: !!opts.seen?.has(cat.id) };
    })
    .filter((c) => c.distance <= radius && (opts.includeDifferent || c.coatMatch !== 'different'))
    .sort(
      (a, b) =>
        coatRank[a.coatMatch] - coatRank[b.coatMatch] || Number(b.mine) - Number(a.mine) || a.distance - b.distance || a.cat.id.localeCompare(b.cat.id),
    );
}

export type SightingAt = { catId: string; createdAt: string };

/** Bu kedi için bekleme süresinin kalanı (ms). 0 ise yeni görme kaydedilebilir. */
export function cooldownLeft(sightings: SightingAt[], catId: string, now: number = Date.now()): number {
  let last = -Infinity;
  for (const s of sightings) if (s.catId === catId) last = Math.max(last, Date.parse(s.createdAt));
  return Math.max(0, last + SIGHTING_COOLDOWN_MS - now);
}

/** Çift kayıtta hangisi kalır: her zaman eski kayıt (ilk keşfeden ve adı korunur). */
export function mergeDirection<C extends { id: string; createdAt: string }>(a: C, b: C): { duplicate: C; survivor: C } {
  const aFirst = a.createdAt < b.createdAt || (a.createdAt === b.createdAt && a.id < b.id);
  return aFirst ? { duplicate: b, survivor: a } : { duplicate: a, survivor: b };
}

/** Birleştirme adayları: bu kedinin yakınındaki diğer kediler (aynı renk önce, sonra en yakın). */
export function mergeCandidates<C extends MatchCat>(cats: C[], cat: C): C[] {
  return cats
    .filter((c) => c.id !== cat.id)
    .map((c) => ({ c, d: distanceMeters(c, cat), same: !!cat.coat && c.coat === cat.coat }))
    .filter((x) => x.d <= MERGE_RADIUS_M)
    .sort((a, b) => Number(b.same) - Number(a.same) || a.d - b.d)
    .map((x) => x.c);
}

/** Sunucudan gelen kural hatalarını (0005_cat_matching.sql "keddy:..." mesajları) koda çevirir. */
export const RULE_ERRORS = ['cooldown', 'too_far', 'rate_limit', 'cat_gone', 'need_account', 'need_sighting', 'already_reported', 'bad_report', 'not_yours',
  // 0016_cat_renames.sql
  'bad_name', 'same_name', 'need_days', 'need_recent', 'already_namer', 'name_fresh', 'rename_cooldown',
  // 0017_comment_filter.sql
  'bad_words', 'address', 'contact', 'comment_gone',
  // 0019_security_hardening.sql
  'account_new', 'bad_nickname', 'nickname_taken',
  // 0023_delete_own_cat.sql
  'not_your_cat'] as const;
export type RuleError = (typeof RULE_ERRORS)[number];
export function ruleError(e: unknown): RuleError | null {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  const m = /keddy:([a-z_]+)/.exec(msg);
  return m && (RULE_ERRORS as readonly string[]).includes(m[1]) ? (m[1] as RuleError) : null;
}

/** Yerel moddaki ve testlerdeki birleştirme: görmeler hayatta kalan kediye taşınır. */
export function mergeSightings<S extends { catId: string }>(sightings: S[], duplicateId: string, survivorId: string): S[] {
  return sightings.map((s) => (s.catId === duplicateId ? { ...s, catId: survivorId } : s));
}
