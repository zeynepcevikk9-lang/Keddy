// Bu cihazda tutulan Keddy verisi: localStorage'daki catstanbul.* anahtarları ve IndexedDB (idb-keyval).
import { clear as idbClear } from 'idb-keyval';

/** Hesap silinince ya da kullanıcı "bu cihazdaki verileri sil" deyince çağrılır. */
export async function clearDeviceData(): Promise<void> {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('catstanbul.') || k.startsWith('keddy.')) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    /* gizli sekme */
  }
  await idbClear().catch(() => {});
  await clearPhotoCache();
}

/** Silinen fotoğrafların bu telefondaki kopyaları (dosya yolunun sonuna göre bulunur). */
export async function forgetCachedPhotos(paths: string[]): Promise<void> {
  if (typeof caches === 'undefined' || !paths.length) return;
  try {
    const cache = await caches.open('keddy-cat-photos');
    for (const req of await cache.keys()) if (paths.some((p) => new URL(req.url).pathname.endsWith(`/${p}`))) await cache.delete(req);
  } catch {
    /* önbellek yok */
  }
}

/** Telefonda saklanan kedi fotoğrafları (vite.config.ts › keddy-cat-photos). */
export async function clearPhotoCache(): Promise<void> {
  if (typeof caches !== 'undefined') await caches.delete('keddy-cat-photos').catch(() => false);
}
