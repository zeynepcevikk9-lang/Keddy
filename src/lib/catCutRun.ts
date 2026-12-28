// Kedi kesiminin tarayıcı tarafı: modelleri indirir (yalnızca ilk "Çıkartma yap"ta, sonra önbellekten) ve WebGL ile çalıştırır.
import type * as TF from '@tensorflow/tfjs-core';
import type { GraphModel } from '@tensorflow/tfjs-converter';
import { type AutoCut, type Cut, cutCat, cutCatAt, FIND, MASK, type Models, type Point } from './catCut';
import { findOp, segmentOp } from './catCutModels';
import type { Box } from './catDetect';

type Loaded = { tf: typeof TF; finder: GraphModel; cutter: GraphModel };
let loading: Promise<Loaded> | null = null;

/** İki modeli (~4,1 MB) hazırlar. Çevrimdışı ilk kullanımda ya da WebGL yoksa hata verir. */
export function loadCatCutter(): Promise<Loaded> {
  loading ??= (async () => {
    const [tf, conv] = await Promise.all([
      import('@tensorflow/tfjs-core'),
      import('@tensorflow/tfjs-converter'),
      import('@tensorflow/tfjs-backend-webgl'),
    ]);
    await tf.ready();
    // Kesim büyük ara görüntüler üretir: boşa çıkanlar telefonun belleğinde birikmesin.
    tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 100 * 1024 * 1024);
    const model = (name: string) => conv.loadGraphModel(`${import.meta.env.BASE_URL}models/${name}/model.json`);
    const [finder, cutter] = await Promise.all([model('cat-find'), model('cat-cut')]);
    return { tf, finder, cutter };
  })();
  loading.catch(() => {
    loading = null; // ağ hatasından sonra yeniden denenebilsin
  });
  return loading;
}

function bind({ tf, finder, cutter }: Loaded, img: HTMLImageElement): Models {
  const crop = (box: Box, size: number) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    c.getContext('2d')!.drawImage(img, ...box, 0, 0, size, size);
    return tf.expandDims(tf.div(tf.cast(tf.browser.fromPixels(c), 'float32'), 255), 0);
  };
  const read = async (t: TF.Tensor) => {
    try {
      return (await t.data()) as Float32Array;
    } finally {
      t.dispose();
    }
  };
  return {
    find: (box) => read(tf.tidy(() => findOp(tf, finder, crop(box, FIND)))),
    segment: (box, at) => read(tf.tidy(() => segmentOp(tf, cutter, crop(box, MASK), box, at))),
  };
}

/** Fotoğraftaki kediyi keser. `at` verilirse kullanıcının dokunduğu yerdekini (fotoğraf pikselinde). */
export async function cutPhoto(img: HTMLImageElement, at?: Point): Promise<AutoCut | null> {
  const m = bind(await loadCatCutter(), img);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!at) return cutCat(m, W, H);
  const cut: Cut | null = await cutCatAt(m, W, H, at);
  return cut && { ...cut, score: 1, sure: true };
}
