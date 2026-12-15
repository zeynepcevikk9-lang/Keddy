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
}
