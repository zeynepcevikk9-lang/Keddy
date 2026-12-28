// Kedi fotoğrafının küçük kopyası. Yükleyen telefon iki boy yükler: asıl fotoğraf "<ad>-k.jpg", küçüğü "<ad>-k-s.jpg".
// Addaki "-k" küçük kopyanın var olduğunu söyler; daha eski fotoğraflarda yoktur, asıl fotoğraf kullanılır.
/** Küçük kopyanın uzun kenarı: koleksiyon kartı ve harita rozeti için yeter (~50 KB; asıl fotoğraf ~200 KB). */
export const SMALL_SIDE = 640;

export const withSmall = (key: string) => `${key}-k`;

/** Küçük kopyanın yolu; yoksa fotoğrafın kendisi. */
export const smallPath = (path: string) => path.replace(/-k\.jpg$/, '-k-s.jpg');
