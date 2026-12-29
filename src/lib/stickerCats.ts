// Koleksiyondaki kediler: kullanıcının gördükleri, en son gördüğü başta.
import { bondLevel, unlocksFor } from './levels';

type C = { id: string; name: string };
type S = { catId: string; createdAt: string; photoPath: string | null };
export type StickerCat = { id: string; name: string; photoPath: string | null };

/** Fotoğraf, kullanıcının o kediyi en son çektiği karedir; başkasının fotoğrafından çıkartma yapılmaz. */
export function stickerCats(cats: C[], sightings: S[], nicknames: Record<string, string>): StickerCat[] {
  const byId = new Map(cats.map((c) => [c.id, c]));
  const seen = new Map<string, S[]>();
  for (const s of [...sightings].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) seen.set(s.catId, [...(seen.get(s.catId) ?? []), s]);
  return [...seen].flatMap(([id, list]) => {
    const cat = byId.get(id);
    if (!cat) return []; // birleşmiş ya da kaldırılmış
    const nickname = unlocksFor(bondLevel(list)).nickname && nicknames[id];
    return [{ id, name: nickname || cat.name, photoPath: list.find((s) => s.photoPath)?.photoPath ?? null }];
  });
}
