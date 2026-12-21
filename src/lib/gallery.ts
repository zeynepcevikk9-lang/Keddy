// Kedi galerisi: bir kediyi görenlerin fotoğrafları (0015_cat_gallery.sql).
// Sunucu kuralının istemci tarafı aynısı; yerel (deneme) mod ve sunucu fonksiyonu yokken kullanılır.

export type GalleryPhoto = {
  /** Fotoğrafın geldiği görme; eski kapak fotoğrafı bir görmeye bağlı değilse null. */
  id: string | null;
  path: string;
  /** Çekildiği gün (İstanbul günü, YYYY-AA-GG). Saat ve konum paylaşılmaz. Bilinmiyorsa null. */
  day: string | null;
  mine: boolean;
  /** Kedinin kapak (resmî) fotoğrafı: her zaman ilk kare. */
  cover: boolean;
  /** Sahibi galeriden gizledi (yalnızca kendi fotoğrafların için true gelebilir). */
  hidden: boolean;
};

/** Bir kişiden en çok kaç fotoğraf görünür (kapak hariç sayılmaz, kapak dahil 4). */
export const PER_PERSON = 4;
export const GALLERY_LIMIT = 40;
/** Kaç farklı kişi bildirince fotoğraf galeriden kalkar. */
export const REPORTS_TO_HIDE = 3;

export type GalleryShot = {
  id: string;
  userId: string;
  photoPath: string | null;
  createdAt: string;
  hidden?: boolean;
  reports?: number;
};

/** İstanbul günü (UTC+3, yaz saati yok). */
export function istanbulDay(iso: string): string {
  return new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10);
}

/** cat_gallery() ile aynı seçim: kapak önce, kişi başı en çok 4, kendi fotoğrafların hep (gizliler dahil). */
export function buildGallery(coverPath: string | null, shots: GalleryShot[], me: string, limit = GALLERY_LIMIT): GalleryPhoto[] {
  const withPhoto = shots.filter((s): s is GalleryShot & { photoPath: string } => !!s.photoPath);
  const isCover = (s: { photoPath: string }) => !!coverPath && s.photoPath === coverPath;
  const newest = (a: GalleryShot, b: GalleryShot) => b.createdAt.localeCompare(a.createdAt);
  const byUser = new Map<string, (GalleryShot & { photoPath: string })[]>();
  for (const s of withPhoto) {
    if (s.userId === me) continue;
    if ((s.hidden && !isCover(s)) || (s.reports ?? 0) >= REPORTS_TO_HIDE) continue;
    (byUser.get(s.userId) ?? byUser.set(s.userId, []).get(s.userId)!).push(s);
  }
  const picked: (GalleryShot & { photoPath: string })[] = [];
  for (const list of byUser.values()) {
    list.sort((a, b) => Number(isCover(b)) - Number(isCover(a)) || newest(a, b));
    list.forEach((s, i) => (i < PER_PERSON || isCover(s)) && picked.push(s));
  }
  picked.push(...withPhoto.filter((s) => s.userId === me).sort(newest).slice(0, 30));

  const seen = new Set<string>();
  const out: (GalleryPhoto & { at: string })[] = [];
  for (const s of picked.sort((a, b) => Number(isCover(b)) - Number(isCover(a)) || newest(a, b))) {
    if (seen.has(s.photoPath)) continue;
    seen.add(s.photoPath);
    out.push({ id: s.id, path: s.photoPath, day: istanbulDay(s.createdAt), mine: s.userId === me, cover: isCover(s), hidden: !!s.hidden, at: s.createdAt });
  }
  if (coverPath && !seen.has(coverPath)) out.unshift({ id: null, path: coverPath, day: null, mine: false, cover: true, hidden: false, at: '' });
  return out.slice(0, Math.max(1, limit)).map(({ at: _at, ...p }) => p);
}

/** Sunucuda galeri yokken (0015 çalıştırılmadı) yalnızca kapak gösterilir. */
export function coverOnly(coverPath: string | null): GalleryPhoto[] {
  return coverPath ? [{ id: null, path: coverPath, day: null, mine: false, cover: true, hidden: false }] : [];
}

/** Başkalarına görünen fotoğraflar (gizlediklerin hariç); sayaç ve şerit için. */
export function shownToOthers(items: GalleryPhoto[]): GalleryPhoto[] {
  return items.filter((p) => !p.hidden || p.cover);
}

/** Lightbox'ta gezinme: uçlardan dönmez. */
export function step(index: number, delta: number, length: number): number {
  return Math.min(Math.max(index + delta, 0), Math.max(length - 1, 0));
}
