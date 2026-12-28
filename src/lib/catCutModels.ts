// Kesim modellerinin TensorFlow.js bağları. Tarayıcı (catCutRun.ts) ve ölçüm betiği aynı işlemleri kullansın diye ayrı.
import type * as TF from '@tensorflow/tfjs-core';
import type { GraphModel } from '@tensorflow/tfjs-converter';
import type { Box } from './catDetect';
import { FIND, MASK, type Point } from './catCut';

/** DeepLab'in (Pascal VOC, 21 sınıf) kedi sınıfı. */
const VOC_CAT = 8;

/** Kedi olasılığı haritası. Girdi: [1,FIND,FIND,3], 0-1 arası renkler. */
export function findOp(tf: Pick<typeof TF, 'sub' | 'mul' | 'softmax' | 'slice'>, model: GraphModel, rgb: TF.Tensor): TF.Tensor {
  const logits = model.predict(tf.sub(tf.mul(rgb, 2), 1)) as TF.Tensor;
  return tf.slice(tf.softmax(logits), [0, 0, 0, VOC_CAT], [1, FIND, FIND, 1]);
}

/** Noktadaki nesnenin maskesi. Girdi: [1,MASK,MASK,3], 0-1 arası renkler; nokta dördüncü kanala işlenir. */
export function segmentOp(tf: Pick<typeof TF, 'concat' | 'tensor'>, model: GraphModel, rgb: TF.Tensor, box: Box, at: Point): TF.Tensor {
  return model.predict(tf.concat([rgb, tf.tensor(pointChannel(box, at), [1, MASK, MASK, 1])], 3)) as TF.Tensor;
}

/** Dokunma kanalı: MASK×MASK, noktanın 10 piksel çevresi 1. */
export function pointChannel(box: Box, at: Point, r = 10): Float32Array {
  const c = new Float32Array(MASK * MASK);
  const cx = Math.min(MASK - 1, Math.max(0, ((at[0] - box[0]) / box[2]) * MASK));
  const cy = Math.min(MASK - 1, Math.max(0, ((at[1] - box[1]) / box[3]) * MASK));
  for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(MASK, cy + r + 1); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(MASK, cx + r + 1); x++) if (Math.hypot(x - cx, y - cy) <= r) c[y * MASK + x] = 1;
  return c;
}
