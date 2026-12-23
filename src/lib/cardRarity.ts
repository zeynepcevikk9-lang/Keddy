// Koleksiyon kartlarının nadirliği ve numarası.
//
// Nadirlik kedinin kendisinden değil, kediyle kurduğun bağdan gelir: aynı kediyi farklı günlerde
// gördükçe kartı "parlar". Böylece her kart zamanla yükseltilebilir ve hile (aynı gün tekrar tekrar
// görmek) işe yaramaz; bağ seviyesi zaten farklı günlerden hesaplanır (levels.ts).
//
//   Sokak   (bağ 0–2)  krem kâğıt, ince çerçeve
//   Mahalle (bağ 3–4)  bronz yaldız çerçeve, hafif parıltı
//   Nadir   (bağ 5)    gümüş yaldız çerçeve, fotoğrafta ışık geçişi
//   Efsane  (bağ 6)    altın çerçeve, holografik yüzey
//
// "İlk baskı": kediyi ilk keşfeden (adını koyan) sensen kartında yaldız mühür olur.
import { BOND_DAY_THRESHOLDS } from './levels';

export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Her nadirliğin başladığı bağ seviyesi. */
export const RARITY_MIN_BOND: Record<Rarity, number> = { common: 0, uncommon: 3, rare: 5, legendary: 6 };

export function rarityFor(bond: number): Rarity {
  if (bond >= RARITY_MIN_BOND.legendary) return 'legendary';
  if (bond >= RARITY_MIN_BOND.rare) return 'rare';
  if (bond >= RARITY_MIN_BOND.uncommon) return 'uncommon';
  return 'common';
}

/** Son görme kartı bir üst nadirliğe çıkardı mı? (Açılış o zaman yeniden oynar.) `bonds`: önceki ve şimdiki bağ. */
export const rarityUp = (before: number, now: number) => before > 0 && rarityRank(rarityFor(now)) > rarityRank(rarityFor(before));

/** Nadirlik sırası (1..4): kartın köşesindeki taş sayısı. */
export const rarityRank = (r: Rarity) => RARITIES.indexOf(r) + 1;

/** Bir sonraki nadirliğe kaç farklı gün kaldı? En üstteyse null. */
export function nextRarity(bond: number, distinctDays: number): { rarity: Rarity; days: number; need: number } | null {
  const cur = rarityFor(bond);
  const next = RARITIES[RARITIES.indexOf(cur) + 1];
  if (!next) return null;
  const need = BOND_DAY_THRESHOLDS[RARITY_MIN_BOND[next] - 1];
  return { rarity: next, days: Math.max(1, need - distinctDays), need };
}

/**
 * Kart numaraları: kediyle ilk karşılaşma sırası (ilk tanıştığın kedi No. 001).
 * Aynı anda tanışılanlar kimliğe göre sıralanır ki numara her açılışta aynı kalsın.
 */
export function cardNumbers(sightings: { catId: string; createdAt: string }[]): Map<string, number> {
  const first = new Map<string, string>();
  for (const s of sightings) {
    const cur = first.get(s.catId);
    if (!cur || s.createdAt < cur) first.set(s.catId, s.createdAt);
  }
  const order = [...first.entries()].sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  return new Map(order.map(([id], i) => [id, i + 1]));
}

/** Koleksiyon numarası. 0 = kart henüz koleksiyonda değil (tanışılmamış kedi): numara yerine çizgi. */
export const fmtCardNo = (n: number) => (n > 0 ? String(n).padStart(3, '0') : '—');
