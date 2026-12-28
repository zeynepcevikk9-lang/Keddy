// Fotoğrafta kedi var mı? Cihazda çalışan küçük bir görüntü sınıflandırıcı (MobileNetV2, ImageNet,
// 8 bit, ~3,5 MB). Fotoğraf hiçbir sunucuya gönderilmez. Model ve TensorFlow.js yalnızca kamera
// ekranı açılınca indirilir, sonra tarayıcı önbelleğinden gelir.
//
// Sokak fotoğraflarında kedi çoğu zaman karenin küçük bir parçasıdır (kapı önünde, kayaların üstünde);
// bütün kareye bakan sınıflandırıcı o zaman "kapı", "sahil" der. Bu yüzden fotoğraf üç ölçekte
// üst üste binen karelere bölünür. Tek bir karede kedi skoru parlaması yetmez: en umutlu kareler biraz
// yakından, biraz uzaktan ve aynadan yeniden bakılarak doğrulanır (ayak, simit, çizim böyle elenir).
// Sonuç üç kademedir: kedi, emin değilim, kedi yok. Arayüz ikincisinde onay, üçüncüsünde yeniden çekim ister.
//
// Bu bir yardımcı kontroldür, güvenlik duvarı değildir: tarayıcıda çalıştığı için kararlı biri atlatabilir.
// Asıl koruma sunucu kuralları ve "Kedi değil" bildirimleridir (0005).

/** ImageNet sınıf numaraları: tekir, kaplan desenli, İran, Siyam, Mısır kedisi, vaşak. */
export const CAT_CLASSES = [281, 282, 283, 284, 285, 287] as const;
/**
 * Doğrulanmış kedi skoru bunun üstündeyse fotoğraf "kedi" sayılır. Doğrulama, en umutlu karelerin
 * biraz yakınına, biraz uzağına ve aynadaki hâline de bakıp dört sonucun ortalamasını alır. Tek bir
 * karede rastgele parlayan sonuçlar (ayak, simit, çizim) böylece elenir; gerçek kedi her bakışta kedidir.
 *
 * Ölçüm (21 Aralık 2026, Wikimedia Commons'tan 271 lisanslı fotoğraf, scripts/cat-check-bench):
 * eski kural (tek karede ≥ 0,25) kedi olmayanların %6,6'sını kabul ediyordu, bu kural %4,2'sini,
 * kalanlar da çoğunlukla tilki, sincap, köpek. Gerçek kedilerin %83'ü doğrudan geçiyor.
 */
export const CAT_THRESHOLD = 0.2;
/** Bunun altındaki doğrulanmış skorlarda ve UNSURE_RAW altındaki ham skorlarda fotoğraf "kedi yok" sayılır. */
export const UNSURE_SCORE = 0.05;
/** Herhangi bir karede ham kedi skoru bunu geçtiyse fotoğraf en kötü "emin değilim" sayılır. */
export const UNSURE_RAW = 0.08;
/** Ham skoru bunu geçen kare taramayı beklemeden hemen doğrulanır (çoğu yakın kedi fotoğrafı burada biter). */
export const EARLY_VERIFY = 0.4;
/** Model girişi. */
const SIZE = 224;
/** Tarama bitince en çok bu kadar aday kare doğrulanır. */
const MAX_VERIFY = 3;

export type CatVerdict = 'cat' | 'unsure' | 'notcat';
export type CatCheck = { verdict: CatVerdict; isCat: boolean; score: number; raw: number };

/** Logit dizisinden (1001 çıktı, 0 = arka plan) kedi sınıflarının softmax toplamı. */
export function catScoreFromLogits(logits: ArrayLike<number>): number {
  const offset = logits.length === 1001 ? 1 : 0;
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > max) max = logits[i];
  let sum = 0;
  for (let i = 0; i < logits.length; i++) sum += Math.exp(logits[i] - max);
  let cat = 0;
  for (const c of CAT_CLASSES) cat += Math.exp(logits[c + offset] - max);
  return cat / sum;
}

export type Box = [x: number, y: number, w: number, h: number];
/** Modele verilecek bir kare: fotoğraftaki yeri, istenirse yatay aynalanmış. */
export type View = { box: Box; flip?: boolean };
/** Verilen karelerin her biri için kedi skoru (0-1) döndürür. */
export type Infer = (views: View[]) => Promise<number[]>;

/**
 * Bakılacak kareler, en olası olandan başlayarak: önce bütün fotoğraf, sonra kısa kenarın
 * %60'ı ve %40'ı boyutunda yarı yarıya üst üste binen kareler, en son kısa kenar boyutundaki kareler.
 */
export function windows(W: number, H: number): Box[] {
  const S = Math.min(W, H);
  const out: Box[] = [[0, 0, W, H]];
  for (const k of [0.6, 0.4, 1]) {
    const s = S * k;
    const nx = Math.max(1, Math.ceil((W - s) / (s / 2)) + 1);
    const ny = Math.max(1, Math.ceil((H - s) / (s / 2)) + 1);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        out.push([nx === 1 ? (W - s) / 2 : (i * (W - s)) / (nx - 1), ny === 1 ? (H - s) / 2 : (j * (H - s)) / (ny - 1), s, s]);
  }
  return out;
}

/** Karenin merkezini koruyarak k katı büyüklükte, fotoğrafın içinde kalan kare. */
export function zoomBox([x, y, w, h]: Box, k: number, W: number, H: number): Box {
  const s = Math.min(Math.max(w, h) * k, W, H);
  const cx = x + w / 2;
  const cy = y + h / 2;
  return [Math.min(Math.max(cx - s / 2, 0), W - s), Math.min(Math.max(cy - s / 2, 0), H - s), s, s];
}

/** Doğrulama bakışları: biraz yakın, biraz uzak, aynadaki hâli. */
export function verifyViews(box: Box, W: number, H: number): View[] {
  return [{ box: zoomBox(box, 0.8, W, H) }, { box: zoomBox(box, 1.25, W, H) }, { box, flip: true }];
}

/** Doğrulanmış skor ve en yüksek ham skordan karar. */
export function verdictOf(score: number, raw: number): CatVerdict {
  if (score >= CAT_THRESHOLD) return 'cat';
  if (score >= UNSURE_SCORE || raw >= UNSURE_RAW) return 'unsure';
  return 'notcat';
}

/**
 * Fotoğrafı tarar ve karar verir. Modelden bağımsızdır: tarayıcı WebGL ile, ölçüm betiği Node ile çağırır.
 * Önce bütün kareler taranır (çok umutlu bir kare hemen doğrulanır, kedi çıkarsa erken biter),
 * sonra en yüksek skorlu birkaç aday doğrulanır.
 */
export async function scanForCat(W: number, H: number, infer: Infer): Promise<CatCheck> {
  const done = (score: number, raw: number): CatCheck => {
    const verdict = verdictOf(score, raw);
    return { verdict, isCat: verdict === 'cat', score, raw };
  };
  const scored: { box: Box; raw: number }[] = [];
  const verified = new Set<number>();
  let best = 0;
  let raw = 0;
  const verify = async (i: number) => {
    verified.add(i);
    const { box, raw: r } = scored[i];
    const v = await infer(verifyViews(box, W, H));
    const mean = (r + v.reduce((a, b) => a + b, 0)) / (v.length + 1);
    best = Math.max(best, mean);
  };
  for (const box of windows(W, H)) {
    const [r] = await infer([{ box }]);
    scored.push({ box, raw: r });
    raw = Math.max(raw, r);
    if (r >= EARLY_VERIFY) {
      await verify(scored.length - 1);
      if (best >= CAT_THRESHOLD) return done(best, raw);
    }
  }
  const order = scored.map((_, i) => i).sort((a, b) => scored[b].raw - scored[a].raw);
  for (const i of order.slice(0, MAX_VERIFY)) {
    if (scored[i].raw < UNSURE_RAW / 2) break; // bu kadar düşükten kedi çıkmaz
    if (!verified.has(i)) await verify(i);
    if (best >= CAT_THRESHOLD) break;
  }
  return done(best, raw);
}

type Tf = typeof import('@tensorflow/tfjs-core');
type Loaded = { tf: Tf; model: import('@tensorflow/tfjs-converter').GraphModel };
let loading: Promise<Loaded> | null = null;
let warmed: Promise<void> | null = null;
let files: Promise<unknown> | null = null;
const MODEL_DIR = `${import.meta.env.BASE_URL}models/cat-check/`;

function load(): Promise<Loaded> {
  loading ??= (async () => {
    const [tf, conv] = await Promise.all([
      import('@tensorflow/tfjs-core'),
      import('@tensorflow/tfjs-converter'),
      import('@tensorflow/tfjs-backend-webgl'),
    ]);
    await tf.ready();
    await files; // önden indirme sürüyorsa aynı dosyayı ikinci kez indirme
    const model = await conv.loadGraphModel(`${MODEL_DIR}model.json`);
    return { tf, model };
  })();
  loading.catch(() => {
    loading = null; // ağ hatasında bir dahaki fotoğrafta yeniden dene
  });
  return loading;
}

/** Modeli arka planda indirir (kamera ekranı açılınca çağrılır, hata sessizce yutulur). */
export function loadCatCheck() {
  load().catch(() => {});
}

/**
 * Modeli boş bir kareyle bir kez çalıştırır. İlk çalıştırmada ekran kartı programları derlenir ve bu, sonraki
 * çalıştırmaların 10 katından uzun sürer; vizör açıkken yapılınca fotoğraf çekildikten sonra beklenmez.
 */
export function warmUpCatCheck() {
  warmed ??= load()
    .then(async ({ tf, model }) => {
      const out = tf.tidy(() => model.predict(tf.zeros([1, SIZE, SIZE, 3])) as import('@tensorflow/tfjs-core').Tensor);
      await out.data();
      out.dispose();
    })
    .catch(() => {
      warmed = null;
    });
}

/**
 * Model dosyalarını uygulama boştayken bir kez önbelleğe indirir ki ilk fotoğrafta 3,5 MB beklenmesin.
 * Yalnızca service worker sayfayı yönetiyorsa (dosya saklanabilsin) ve veri tasarrufu kapalıysa.
 */
export async function prefetchCatCheck() {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (files || loading || !navigator.onLine || net?.saveData || /2g/.test(net?.effectiveType ?? '')) return;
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
 * Fotoğrafta kedi arar. Model yüklenemezse (eski cihaz, WebGL yok, çevrimdışı ilk kullanım) null
 * döner: o zaman kontrol atlanır ve kayıt eskisi gibi devam eder.
 */
export async function checkCatPhoto(photo: Blob): Promise<CatCheck | null> {
  let m: Loaded;
  try {
    m = await load();
  } catch {
    return null;
  }
  const bmp = await createImageBitmap(photo);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const infer: Infer = async (views) => {
    const out: number[] = [];
    for (const { box: [x, y, w, h], flip } of views) {
      ctx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? SIZE : 0, 0);
      ctx.drawImage(bmp, x, y, w, h, 0, 0, SIZE, SIZE);
      const t = m.tf.tidy(() => {
        const input = m.tf.expandDims(m.tf.div(m.tf.cast(m.tf.browser.fromPixels(canvas), 'float32'), 255), 0);
        return m.model.predict(input) as import('@tensorflow/tfjs-core').Tensor;
      });
      const logits = await t.data();
      t.dispose();
      out.push(catScoreFromLogits(logits));
    }
    return out;
  };
  try {
    return await scanForCat(bmp.width, bmp.height, infer);
  } finally {
    bmp.close();
  }
}
