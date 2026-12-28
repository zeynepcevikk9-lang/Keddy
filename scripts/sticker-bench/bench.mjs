// Çıkartma kesiminin ölçümü: COCO val2017'deki kedili fotoğraflarda uygulamanın kendi kesim kodunu
// (src/lib/catCut.ts) çalıştırır ve sonucu elle çizilmiş kedi sınırlarıyla karşılaştırır (IoU).
// Kurulum ve sonuçlar: README.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { registerHooks } from 'node:module';
// Uygulama kodu uzantısız içe aktarır ('./catDetect'); Node'a .ts eklet.
registerHooks({ resolve: (s, c, next) => next(c.parentURL?.includes('/src/lib/') && /^\.\/[^.]+$/.test(s) ? `${s}.ts` : s, c) });

const here = path.dirname(fileURLToPath(import.meta.url));
const [dir, out, shard = '0/1'] = process.argv.slice(2);
const need = createRequire(path.join(process.env.BENCH_MODULES ?? here, 'x.js'));
const tf = need('@tensorflow/tfjs-node');
const sharp = need('sharp');
const { cutCat, cutCatAt, FIND, innerPoint, MASK } = await import('../../src/lib/catCut.ts');
const { findOp, segmentOp } = await import('../../src/lib/catCutModels.ts');
const load = (n) => tf.loadGraphModel(`file://${path.resolve(here, '../../public/models', n, 'model.json')}`);
const [finder, cutter] = await Promise.all([load('cat-find'), load('cat-cut')]);

const [si, sn] = shard.split('/').map(Number);
const list = JSON.parse(fs.readFileSync(path.join(dir, 'cats.json'), 'utf8')).filter((_, i) => i % sn === si);
const T = 256; // karşılaştırma ızgarası (uzun kenar)
const rows = [];
for (const s of list) {
  const { data, info } = await sharp(path.join(dir, 'cat', s.file)).rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const img = tf.tensor3d(data, [H, W, 3], 'int32').toFloat().expandDims(0);
  const crop = (b, n) => tf.image.cropAndResize(img, [[b[1] / H, b[0] / W, (b[1] + b[3]) / H, (b[0] + b[2]) / W]], [0], [n, n]).div(255);
  const read = async (t) => { const d = await t.data(); t.dispose(); return d; };
  const models = {
    find: async (box) => read(tf.tidy(() => findOp(tf, finder, crop(box, FIND)))),
    segment: async (box, at) => read(tf.tidy(() => segmentOp(tf, cutter, crop(box, MASK), box, at))),
  };
  const k = T / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k);
  const truth = s.cats.map((c) => polygonMask(c.segmentation, w, h, k));
  const onGrid = (cut) => {
    const m = new Uint8Array(w * h);
    if (cut) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = ((x + 0.5) / k - cut.box[0]) / cut.box[2], fy = ((y + 0.5) / k - cut.box[1]) / cut.box[3];
      if (fx >= 0 && fx < 1 && fy >= 0 && fy < 1) m[y * w + x] = cut.mask[Math.floor(fy * MASK) * MASK + Math.floor(fx * MASK)] >= 0.5 ? 1 : 0;
    }
    return m;
  };
  const iou = (a, b) => { let i = 0, u = 0; for (let p = 0; p < a.length; p++) { i += a[p] & b[p]; u += a[p] | b[p]; } return u ? i / u : 0; };
  const auto = await cutCat(models, W, H);
  const am = onGrid(auto);
  const big = s.cats.reduce((a, c, i) => (c.area > s.cats[a].area ? i : a), 0);
  // Dokunma: en büyük kedinin en kalın yerine basılmış gibi.
  const sq = new Float32Array(MASK * MASK);
  for (let y = 0; y < MASK; y++) for (let x = 0; x < MASK; x++) sq[y * MASK + x] = truth[big][Math.floor((y / MASK) * h) * w + Math.floor((x / MASK) * w)];
  const [ix, iy] = innerPoint(sq, MASK);
  const tap = await cutCatAt(models, W, H, [((ix + 0.5) / MASK) * W, ((iy + 0.5) / MASK) * H]);
  rows.push({ file: s.file, cats: s.cats.length, person: s.person, size: s.cats[big].area / (W * H), auto: auto ? Math.max(...truth.map((t) => iou(am, t))) : null,
    score: auto?.score ?? 0, sure: !!auto?.sure, tap: iou(onGrid(tap), truth[big]), point: [ix / MASK, iy / MASK], box: auto?.box });
  if (process.env.DUMP) await sharp(Buffer.from(am.map((v) => v * 255)), { raw: { width: w, height: h, channels: 1 } }).png().toFile(path.join(process.env.DUMP, s.file + '.png'));
  img.dispose();
}
fs.writeFileSync(out, JSON.stringify(rows));

/** COCO çokgenini ızgaraya boyar (tek-çift kuralı, çokgenler birleşir). */
function polygonMask(polys, w, h, k) {
  const m = new Uint8Array(w * h);
  for (const p of polys)
    for (let y = 0; y < h; y++) {
      const cy = (y + 0.5) / k, xs = [];
      for (let i = 0; i < p.length; i += 2) {
        const [x1, y1, x2, y2] = [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]];
        if (y1 > cy !== y2 > cy) xs.push(x1 + ((cy - y1) * (x2 - x1)) / (y2 - y1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] * k - 0.5)); x < w && (x + 0.5) / k < xs[i + 1]; x++) m[y * w + x] = 1;
    }
  return m;
}
