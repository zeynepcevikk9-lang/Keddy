// Kedi kontrolü modelini yükler ve çalıştırır. Hem arka plan işçisinde (catCheck.worker.ts) hem de, işçi
// kullanılamıyorsa, sayfanın kendisinde çalışır (catCheck.ts seçer).
import { type CatCheck, catScoreFromLogits, type Infer, scanForCat } from './catDetect';

/** Model girişi. */
const SIZE = 224;
export const MODEL_DIR = `${import.meta.env.BASE_URL}models/cat-check/`;

type Loaded = { tf: typeof import('@tensorflow/tfjs-core'); model: import('@tensorflow/tfjs-converter').GraphModel };
let loading: Promise<Loaded> | null = null;

export function loadModel(): Promise<Loaded> {
  loading ??= (async () => {
    const [tf, conv] = await Promise.all([
      import('@tensorflow/tfjs-core'),
      import('@tensorflow/tfjs-converter'),
      import('@tensorflow/tfjs-backend-webgl'),
    ]);
    await tf.ready();
    const model = await conv.loadGraphModel(`${MODEL_DIR}model.json`);
    return { tf, model };
  })();
  loading.catch(() => {
    loading = null; // ağ hatasında bir dahaki fotoğrafta yeniden dene
  });
  return loading;
}

/** Modeli boş bir kareyle bir kez çalıştırır: ekran kartı programları şimdi derlenir, fotoğraf beklemez. */
export async function warmModel() {
  const { tf, model } = await loadModel();
  const out = tf.tidy(() => model.predict(tf.zeros([1, SIZE, SIZE, 3])) as import('@tensorflow/tfjs-core').Tensor);
  await out.data();
  out.dispose();
}

function square(): HTMLCanvasElement | OffscreenCanvas {
  if (typeof document === 'undefined') return new OffscreenCanvas(SIZE, SIZE);
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  return c;
}

export async function runCatCheck(photo: Blob): Promise<CatCheck> {
  const { tf, model } = await loadModel();
  const bmp = await createImageBitmap(photo);
  const canvas = square();
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const infer: Infer = async (views) => {
    const out: number[] = [];
    for (const { box: [x, y, w, h], flip } of views) {
      ctx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? SIZE : 0, 0);
      ctx.drawImage(bmp, x, y, w, h, 0, 0, SIZE, SIZE);
      const t = tf.tidy(() => {
        const input = tf.expandDims(tf.div(tf.cast(tf.browser.fromPixels(canvas as HTMLCanvasElement), 'float32'), 255), 0);
        return model.predict(input) as import('@tensorflow/tfjs-core').Tensor;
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
