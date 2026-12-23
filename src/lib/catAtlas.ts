// Kedi Atlası: dokuz tüy rengi, dokuz boşluk. Bir renkten kedi tanıyınca o boşluk dolar.
// Kullanıcının kendi görmelerinden ve kedilerin ortak renk etiketinden (0005) hesaplanır; ayrı kayıt tutulmaz.
// Bir kedinin tek rengi olduğu için aynı kedi iki boşluğu dolduramaz.
import { type Coat, COATS } from './matching';

/** Atlasa giren renkler ("Diğer" bir tür değildir, boşluğu yoktur). */
export const ATLAS_COATS = COATS.filter((c) => c !== 'other');
export type AtlasCoat = Coat;

export type AtlasCat = { id: string; name: string; area: string; coat?: Coat | null };
export type AtlasSighting = { catId: string; createdAt: string; photoPath: string | null };

export type AtlasSlot = {
  coat: AtlasCoat;
  /** Bu renkten tanıdığın farklı kedi sayısı (0: boşluk henüz siluet). */
  mine: number;
  /** Boşluğu dolduran kedi: bu renkten ilk tanıştığın. */
  firstCat: { id: string; name: string } | null;
  firstAt: string | null;
  /** Bu renkten kendi çektiğin en yeni fotoğraf. */
  photoPath: string | null;
  /** Boşluk doluysa boş; değilse bu renkten kedilerin en çok görüldüğü en fazla iki semt (yalnızca semt adı). */
  areas: string[];
};

export function catAtlas(cats: AtlasCat[], sightings: AtlasSighting[]): AtlasSlot[] {
  const byId = new Map(cats.map((c) => [c.id, c]));
  const sorted = [...sightings].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return ATLAS_COATS.map((coat) => {
    const mine = sorted.filter((s) => byId.get(s.catId)?.coat === coat);
    const first = mine[0] ? byId.get(mine[0].catId)! : null;
    return {
      coat,
      mine: new Set(mine.map((s) => s.catId)).size,
      firstCat: first && { id: first.id, name: first.name },
      firstAt: mine[0]?.createdAt ?? null,
      photoPath: mine.filter((s) => s.photoPath).at(-1)?.photoPath ?? null,
      areas: first ? [] : topAreas(cats.filter((c) => c.coat === coat)),
    };
  });
}

function topAreas(cats: AtlasCat[]): string[] {
  const n = new Map<string, number>();
  for (const c of cats) {
    const a = c.area.trim();
    if (a) n.set(a, (n.get(a) ?? 0) + 1);
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, 2).map(([a]) => a);
}

export const atlasFound = (slots: AtlasSlot[]) => slots.filter((s) => s.mine > 0).length;

/** Tanıdığın ama rengi yazılmamış kediler (atlasa sayılamıyor), en son görülen başta. */
export function untagged<C extends AtlasCat>(cats: C[], sightings: AtlasSighting[]): C[] {
  const last = new Map<string, string>();
  for (const s of sightings) if ((last.get(s.catId) ?? '') < s.createdAt) last.set(s.catId, s.createdAt);
  return cats.filter((c) => !c.coat && last.has(c.id)).sort((a, b) => last.get(b.id)!.localeCompare(last.get(a.id)!));
}

/** Oran ancak bu kadar etiketli kedi varsa söylenir; azsa sayı yanıltır. */
const MIN_TAGGED = 40;
const SELDOM = 0.06;
/** Keddy'deki kedilere göre az görülen renk mi? */
export function seldomSeen(coat: Coat, cats: { coat?: Coat | null }[]): boolean {
  const tagged = cats.filter((c) => c.coat && c.coat !== 'other');
  if (tagged.length < MIN_TAGGED) return false;
  return tagged.filter((c) => c.coat === coat).length / tagged.length <= SELDOM;
}
