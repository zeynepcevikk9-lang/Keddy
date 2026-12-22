// Kedi kontrolünün ölçümü: sources.json'daki lisanslı Wikimedia Commons fotoğraflarını indirir,
// uygulamadaki aynı karar kodunu (src/lib/catDetect.ts → scanForCat) Node'da çalıştırır,
// yanlış kabul / yanlış red oranlarını eski kuralla (tek karede ≥ 0,25) karşılaştırır.
//
// Kurulum (uygulamaya bağımlılık eklemez):
//   npm i --no-save @tensorflow/tfjs-node@4.22.0 sharp
//   node --experimental-strip-types scripts/cat-check-bench/bench.mjs [önbellek klasörü]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tf from '@tensorflow/tfjs-node';
import sharp from 'sharp';
import { catScoreFromLogits, scanForCat, windows } from '../../src/lib/catDetect.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const cache = process.argv[2] ?? path.join(here, '.cache');
const sources = JSON.parse(fs.readFileSync(path.join(here, 'sources.json'), 'utf8'));
const model = await tf.loadGraphModel(`file://${path.resolve(here, '../../public/models/cat-check/model.json')}`);
const UA = { 'User-Agent': 'keddy-cat-check-bench/1.0' };
const OLD_THRESHOLD = 0.25;

async function download(s) {
  const file = path.join(cache, s.file);
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(cache, { recursive: true });
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=1024&titles=${encodeURIComponent(decodeURIComponent(s.source.split('/wiki/')[1]))}`;
  const page = Object.values((await (await fetch(api, { headers: UA })).json()).query.pages)[0];
  const url = page.imageinfo[0].thumburl.replace('thumb.wikimedia.org', 'upload.wikimedia.org');
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

const rows = [];
for (const s of sources) {
  let file;
  try {
    file = await download(s);
  } catch (e) {
    console.error('atlandı', s.file, e.message);
    continue;
  }
  // Uygulama gibi: en uzun kenar 1280 piksele küçültülür.
  const { data, info } = await sharp(file).rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const img = tf.tensor3d(data, [H, W, 3], 'int32').toFloat().expandDims(0);
  const memo = new Map();
  const infer = async (views) => {
    const out = [];
    for (const { box: [x, y, w, h], flip } of views) {
      const key = `${x},${y},${w},${flip}`;
      if (!memo.has(key)) {
        const t = tf.tidy(() => {
          let c = tf.image.cropAndResize(img, [[y / H, x / W, (y + h) / H, (x + w) / W]], [0], [224, 224]).div(255);
          if (flip) c = tf.reverse(c, 2);
          return model.predict(c).squeeze();
        });
        memo.set(key, catScoreFromLogits(await t.data()));
        t.dispose();
      }
      out.push(memo.get(key));
    }
    return out;
  };
  const oldRaw = Math.max(...(await infer(windows(W, H).map((box) => ({ box })))));
  const r = await scanForCat(W, H, infer);
  img.dispose();
  rows.push({ ...s, old: oldRaw >= OLD_THRESHOLD, verdict: r.verdict, score: +r.score.toFixed(3), raw: +r.raw.toFixed(3) });
  process.stdout.write('.');
}
console.log();

const pct = (a, b) => `${a}/${b} (%${((100 * a) / b).toFixed(1)})`;
const cats = rows.filter((r) => r.label === 'cat');
const non = rows.filter((r) => r.label === 'notcat');
const count = (list, v) => list.filter((r) => r.verdict === v).length;
console.log(`Fotoğraf: ${rows.length} (kedi ${cats.length}, kedi değil ${non.length})`);
console.log(`Eski kural  yanlış kabul ${pct(non.filter((r) => r.old).length, non.length)}  yanlış red ${pct(cats.filter((r) => !r.old).length, cats.length)}`);
console.log(`Yeni kural  yanlış kabul ${pct(count(non, 'cat'), non.length)}  doğrudan geçen kedi ${pct(count(cats, 'cat'), cats.length)}`);
console.log(`  kediler:      kedi ${count(cats, 'cat')}, emin değil ${count(cats, 'unsure')}, kedi yok ${count(cats, 'notcat')}`);
console.log(`  kedi değiller: kedi ${count(non, 'cat')}, emin değil ${count(non, 'unsure')}, kedi yok ${count(non, 'notcat')}`);
const groups = [...new Set(rows.map((r) => r.group))];
for (const g of groups) {
  const l = rows.filter((r) => r.group === g);
  console.log(`  ${g.padEnd(12)} ${String(l.length).padStart(3)}  eski kabul ${l.filter((r) => r.old).length}  yeni: kedi ${count(l, 'cat')} / emin değil ${count(l, 'unsure')} / yok ${count(l, 'notcat')}`);
}
fs.writeFileSync(path.join(cache, 'results.json'), JSON.stringify(rows, null, 1));
