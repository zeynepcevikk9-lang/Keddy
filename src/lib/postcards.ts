// İlçe kartpostalları: bir ilçede 10 farklı kedi görünce kartpostal açılır, 20 kedide kenarı altın olur.
// Kurallar (hileye karşı):
//   * aynı kedi bir kez sayılır,
//   * görmeler en az İKİ FARKLI GÜNDE (İstanbul saati) olmalı,
//   * görmenin ilçesi ve zamanı sunucuda yazılır (sightings.district, created_at = now()),
//     30 dakika kuralı ve günlük sınırlar aynen geçerli (0005).
// Her şey kullanıcının kendi görmelerinden hesaplanır; ayrıca "açıldı" kaydı tutulmaz.
// Kedi anları (uyuyan, merdivende, ...) isteğe bağlıdır; kartpostalın arkasına not olur, kilidi etkilemez.

import { DISTRICTS, type District, districtById } from '../data/istanbulDistricts';
import { istanbulDay, type MomentId } from './moments';
import { legacyUnlockedAt } from './postcardsLegacy';

export const POSTCARD_CATS = 10;
export const POSTCARD_GOLD = 20;
export const POSTCARD_DAYS = 2;

export type MomentSighting = {
  id: string;
  catId: string;
  createdAt: string;
  moment: MomentId | null;
  district: string | null;
};

export type PostcardProgress<S extends MomentSighting = MomentSighting> = {
  district: District;
  /** İlçede görülen farklı kediler, ilk görmeleriyle (eskiden yeniye). */
  cats: S[];
  /** Kilide sayılan kedi (en çok `total`). */
  done: number;
  total: number;
  /** Kedi sayısı tamam ama hepsi aynı gün: bir başka gün daha gerekiyor. */
  needsAnotherDay: boolean;
  unlocked: boolean;
  /** Kartpostalın açıldığı an (açan görmenin zamanı). */
  unlockedAt: string | null;
  gold: boolean;
  goldAt: string | null;
  started: boolean;
};

/** Bir ilçenin kartpostal durumu. `sightings` kullanıcının bütün görmeleri olabilir; ilçeye göre süzülür. */
export function postcardProgress<S extends MomentSighting>(district: District, sightings: S[]): PostcardProgress<S> {
  const here = sightings.filter((s) => s.district === district.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const cats = new Map<string, S>();
  const days = new Set<string>();
  let unlockedAt: string | null = null;
  let goldAt: string | null = null;
  for (const s of here) {
    if (!cats.has(s.catId)) cats.set(s.catId, s);
    days.add(istanbulDay(s.createdAt));
    if (days.size < POSTCARD_DAYS) continue;
    if (!unlockedAt && cats.size >= POSTCARD_CATS) unlockedAt = s.createdAt;
    if (!goldAt && cats.size >= POSTCARD_GOLD) goldAt = s.createdAt;
  }
  const old = legacyUnlockedAt(district, here);
  if (old && (!unlockedAt || old < unlockedAt)) unlockedAt = old;
  return {
    district,
    cats: [...cats.values()],
    done: Math.min(cats.size, POSTCARD_CATS),
    total: POSTCARD_CATS,
    needsAnotherDay: !unlockedAt && cats.size >= POSTCARD_CATS,
    unlocked: !!unlockedAt,
    unlockedAt,
    gold: !!goldAt,
    goldAt,
    started: cats.size > 0,
  };
}

/** Bütün ilçelerin kartpostal durumu (veri sırasıyla). */
export function allPostcards<S extends MomentSighting>(sightings: S[]): PostcardProgress<S>[] {
  const byDistrict = new Map<string, S[]>();
  for (const s of sightings) {
    if (!s.district) continue;
    const list = byDistrict.get(s.district);
    if (list) list.push(s);
    else byDistrict.set(s.district, [s]);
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

export { districtById };
