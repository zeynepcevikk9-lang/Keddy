// Fotoğrafta kedi var mı? Cihazda çalışan küçük bir görüntü sınıflandırıcı (MobileNetV2, ImageNet,
// 8 bit, ~3,5 MB). Fotoğraf hiçbir sunucuya gönderilmez. Model ve TensorFlow.js yalnızca kamera
// ekranı açılınca indirilir, sonra tarayıcı önbelleğinden gelir.
//
// Sokak fotoğraflarında kedi çoğu zaman karenin küçük bir parçasıdır (kapı önünde, kayaların üstünde);
// bütün kareye bakan sınıflandırıcı o zaman "kapı", "sahil" der. Bu yüzden fotoğraf üç ölçekte
// üst üste binen karelere bölünür, herhangi birinde kedi bulunursa yeterlidir.
//
// Bu bir yardımcı kontroldür, güvenlik duvarı değildir: tarayıcıda çalıştığı için kararlı biri atlatabilir.
// Asıl koruma sunucu kuralları ve "Kedi değil" bildirimleridir (0005).

/** ImageNet sınıf numaraları: tekir, kaplan desenli, İran, Siyam, Mısır kedisi, vaşak. */
export const CAT_CLASSES = [281, 282, 283, 284, 285, 287] as const;
/**
 * Bir karede kedi olasılığı bunun üstündeyse fotoğraf "kedi" sayılır. Denemede kedili sokak
 * fotoğrafları 0,7-0,8, kedisiz manzara ve görseller en çok 0,06 verdi.
 */
export const CAT_THRESHOLD = 0.25;
/** Model girişi. */
const SIZE = 224;

export type CatCheck = { isCat: boolean; score: number };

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

type Tf = typeof import('@tensorflow/tfjs-core');
type Loaded = { tf: Tf; model: import('@tensorflow/tfjs-converter').GraphModel };
let loading: Promise<Loaded> | null = null;

function load(): Promise<Loaded> {
  loading ??= (async () => {
    const [tf, conv] = await Promise.all([
      import('@tensorflow/tfjs-core'),
      import('@tensorflow/tfjs-converter'),
      import('@tensorflow/tfjs-backend-webgl'),
    ]);
    await tf.ready();
    const model = await conv.loadGraphModel(`${import.meta.env.BASE_URL}models/cat-check/model.json`);
    return { tf, model };
  })();
  loading.catch(() => {
    loading = null; // ağ hatasında bir dahaki fotoğrafta yeniden dene
  });
  return loading;
}

/** Arka planda modeli hazırlar (kamera açılınca çağrılır, hata sessizce yutulur). */
export function warmUpCatCheck() {
  load().catch(() => {});
}

/**
 * Fotoğrafta kedi arar; kedi bulunur bulunmaz durur. Model yüklenemezse (eski cihaz, WebGL yok,
 * çevrimdışı ilk kullanım) null döner: o zaman kontrol atlanır ve kayıt eskisi gibi devam eder.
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
  let best = 0;
  try {
    for (const [x, y, w, h] of windows(bmp.width, bmp.height)) {
      ctx.drawImage(bmp, x, y, w, h, 0, 0, SIZE, SIZE);
      const out = m.tf.tidy(() => {
        const input = m.tf.expandDims(m.tf.div(m.tf.cast(m.tf.browser.fromPixels(canvas), 'float32'), 255), 0);
        return m.model.predict(input) as import('@tensorflow/tfjs-core').Tensor;
      });
      const logits = await out.data();
      out.dispose();
      best = Math.max(best, catScoreFromLogits(logits));
      if (best >= CAT_THRESHOLD) break;
    }
  } finally {
    bmp.close();
  }
  return { isCat: best >= CAT_THRESHOLD, score: best };
}
