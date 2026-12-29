// Uygulamanın kedi kontrolü: işi arka plan işçisine (catCheck.worker.ts) verir. Model hazırlanırken ekran kartı
// programlarının derlenmesi sayfayı saniyelerce donduruyordu (deklanşöre basınca fotoğraf geç geliyordu); işçide
// derlenince kamera akmaya devam eder. İşçi kullanılamıyorsa aynı kontrol sayfanın kendisinde çalışır.
import type { CatCheck } from './catDetect';
import { loadModel, MODEL_DIR, runCatCheck, warmModel } from './catModel';

export type WorkerRequest = { id: number } & ({ type: 'load' | 'warm' } | { type: 'check'; photo: Blob });
export type WorkerReply = { id: number; result?: CatCheck; error?: string };
type Job = { type: 'load' | 'warm' } | { type: 'check'; photo: Blob };

/** İşçi bu sürede cevap vermezse takılmış sayılır, kontrol sayfada yapılır. */
const WORKER_WAIT_MS = 45_000;

let worker: Worker | null = null;
let broken = false;
let nextId = 0;
const waiting = new Map<number, { resolve: (r: CatCheck | undefined) => void; reject: (e: Error) => void }>();

/** İşçiden vazgeç: bekleyen işler de sayfaya düşer. */
function giveUp(why: string) {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const w of waiting.values()) w.reject(new Error(why));
  waiting.clear();
}

function getWorker(): Worker | null {
  if (broken || worker) return worker;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    broken = true;
    return null;
  }
  try {
    worker = new Worker(new URL('./catCheck.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    broken = true;
    return null;
  }
  worker.onerror = () => giveUp('worker error');
  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    const w = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error === 'unsupported') giveUp(data.error);
    if (data.error) w?.reject(new Error(data.error));
    else w?.resolve(data.result);
  };
  return worker;
}

function ask(w: Worker, job: Job): Promise<CatCheck | undefined> {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    // Yüklemede süre tutulmaz: yavaş bağlantıda model uzun sürede iner, bu takılma değildir.
    const timer = job.type === 'load' ? undefined : setTimeout(() => giveUp('worker timeout'), WORKER_WAIT_MS);
    const end = <T>(f: (v: T) => void) => (v: T) => {
      clearTimeout(timer);
      f(v);
    };
    waiting.set(id, { resolve: end(resolve), reject: end(reject) });
    w.postMessage({ id, ...job } satisfies WorkerRequest);
  });
}

/** İşi işçide yapar; işçi yoksa ya da bozulduysa sayfada. İşçideki ağ hatası sayfada yeniden denenmez. */
async function run(job: Job, here: () => Promise<CatCheck | void>): Promise<CatCheck | undefined> {
  await files; // önden indirme sürüyorsa aynı dosyayı ikinci kez indirme
  const w = getWorker();
  if (w) {
    try {
      if (job.type !== 'load') await ask(w, { type: 'load' });
      return await ask(w, job);
    } catch (e) {
      if (!broken) throw e;
    }
  }
  return (await here()) ?? undefined;
}

/** Modeli arka planda indirir (kamera ekranı açılınca çağrılır, hata sessizce yutulur). */
export function loadCatCheck() {
  run({ type: 'load' }, async () => void (await loadModel())).catch(() => {});
}

let warmed: Promise<unknown> | null = null;
/**
 * Modeli boş bir kareyle bir kez çalıştırır. İlk çalıştırma sonrakilerin 10 katından uzun sürer;
 * vizör açıkken yapılınca fotoğraf çekildikten sonra beklenmez.
 */
export function warmUpCatCheck() {
  warmed ??= run({ type: 'warm' }, warmModel).catch(() => {
    warmed = null;
  });
}

let files: Promise<unknown> | null = null;
/**
 * Model dosyalarını uygulama boştayken bir kez önbelleğe indirir ki ilk fotoğrafta 3,5 MB beklenmesin.
 * Yalnızca service worker sayfayı yönetiyorsa (dosya saklanabilsin) ve veri tasarrufu kapalıysa.
 */
export async function prefetchCatCheck() {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (files || worker || !navigator.onLine || net?.saveData || /2g/.test(net?.effectiveType ?? '')) return;
  if (!navigator.serviceWorker?.controller) return;
  if (await caches.match(`${MODEL_DIR}weights.bin`)) return;
  files ??= Promise.all(
    ['model.json', 'weights.bin'].map((f) =>
      fetch(MODEL_DIR + f)
        .then((r) => r.arrayBuffer())
        .catch(() => null),
    ),
  );
}

/**
 * Fotoğrafta kedi arar. Model çalışamazsa (eski cihaz, WebGL yok, çevrimdışı ilk kullanım) null
 * döner: o zaman kontrol atlanır ve kayıt eskisi gibi devam eder.
 */
export async function checkCatPhoto(photo: Blob): Promise<CatCheck | null> {
  try {
    return (await run({ type: 'check', photo }, () => runCatCheck(photo))) ?? null;
  } catch {
    return null;
  }
}
