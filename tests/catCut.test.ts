import { describe, expect, it } from 'vitest';
import { addToMap, bounds, boxAround, type Cut, cutCat, cutCatAt, FIND, innerPoint, keepPart, MASK, type Models, roughCat, tiles } from '../src/lib/catCut';
import { pointChannel } from '../src/lib/catCutModels';
import type { Box } from '../src/lib/catDetect';
import { edgeAlpha } from '../src/lib/sticker';

/** Fotoğraf pikselinde verilen dikdörtgenleri, istenen karenin içinde boyayan sahte maske. */
function paint(rects: Box[], box: Box, size: number): Float32Array {
  const m = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const px = box[0] + ((x + 0.5) / size) * box[2];
      const py = box[1] + ((y + 0.5) / size) * box[3];
      if (rects.some(([a, b, w, h]) => px >= a && px < a + w && py >= b && py < b + h)) m[y * size + x] = 1;
    }
  return m;
}
const W = 800;
const H = 600;
const CAT: Box = [200, 150, 300, 240];
/** `finds`: DeepLab'in kedi dediği yer; `cuts`: MagicTouch'ın kestiği yerler. */
const fake = (finds: Box[], cuts: Box[]): Models => ({
  find: async (box) => paint(finds, box, FIND),
  segment: async (box) => paint(cuts, box, MASK),
});
const inPhoto = (c: Cut) => boxAround(c, MASK, W, H, 0)!;

describe('kedi kesimi', () => {
  it('iki model aynı yeri gösterince emin olur ve kediyi çerçeveler', async () => {
    const cut = (await cutCat(fake([CAT], [CAT]), W, H))!;
    expect(cut.sure).toBe(true);
    inPhoto(cut).forEach((v, i) => expect(Math.abs(v - CAT[i])).toBeLessThan(6));
  });

  it('kesim kedinin olduğu yerle uyuşmazsa emin olmaz (kullanıcı kediye dokunur)', async () => {
    const cut = await cutCat(fake([CAT], [[0, 0, W, H]]), W, H);
    expect(cut?.sure).toBe(false);
  });

  it('kedi izi yoksa null döner', async () => {
    expect(await cutCat(fake([], [CAT]), W, H)).toBeNull();
  });

  it('dokunulan kediyi keser, yanındaki kopuk kediyi almaz', async () => {
    const other: Box = [600, 150, 120, 200];
    const cut = (await cutCatAt(fake([], [CAT, other]), W, H, [350, 270]))!;
    inPhoto(cut).forEach((v, i) => expect(Math.abs(v - CAT[i])).toBeLessThan(6));
  });

  it('dokunulan yerde bir şey yoksa null döner', async () => {
    expect(await cutCatAt(fake([], []), W, H, [10, 10])).toBeNull();
  });
});

describe('maske araçları', () => {
  it('keepPart noktanın parçasını bırakır, kırıntıyı siler', () => {
    const m = paint([[5, 5, 20, 20], [40, 40, 20, 20], [30, 5, 1, 1]], [0, 0, 64, 64], 64);
    expect(bounds(keepPart(m, 64, 31, 6), 64)).toEqual({ x0: 5, y0: 5, x1: 25, y1: 25, area: 400 });
    expect(bounds(keepPart(m, 64, 45, 45), 64)?.x0).toBe(40);
    expect(bounds(keepPart(new Float32Array(64 * 64), 64, 1, 1), 64)).toBeNull();
  });

  it('innerPoint kuyruğu değil gövdenin ortasını bulur', () => {
    const [x, y] = innerPoint(paint([[10, 10, 30, 30], [40, 24, 20, 2]], [0, 0, 64, 64], 64), 64);
    expect(Math.hypot(x - 25, y - 25)).toBeLessThan(4);
  });

  it('küçük karelerdeki iz fotoğraf haritasına doğru yere işlenir', () => {
    const map = new Float32Array(192 * 192);
    for (const b of tiles(W, H, 0.6)) addToMap(map, W, H, b, paint([CAT], b, FIND));
    const r = boxAround({ box: [0, 0, W, H], mask: roughCat(map)! }, 192, W, H, 0)!;
    r.forEach((v, i) => expect(Math.abs(v - CAT[i])).toBeLessThan(10));
  });

  it('kareler fotoğrafı tam kaplar', () => {
    for (const k of [1, 0.6]) {
      const t = tiles(W, H, k);
      expect(Math.min(...t.map((b) => b[0]))).toBeCloseTo(0);
      expect(Math.max(...t.map((b) => b[0] + b[2]))).toBeCloseTo(W);
      expect(Math.max(...t.map((b) => b[1] + b[3]))).toBeCloseTo(H);
    }
    expect(tiles(500, 500, 1)).toEqual([[0, 0, 500, 500]]);
  });

  it('dokunma kanalı noktayı karenin içine yerleştirir', () => {
    const c = pointChannel([100, 100, 200, 200], [200, 150]);
    expect(c[128 * MASK + 256]).toBe(1);
    expect(c[128 * MASK + 280]).toBe(0);
  });

  it('kenar yumuşar ama içi dolu, dışı boş kalır', () => {
    const a = edgeAlpha(paint([[16, 16, 32, 32]], [0, 0, 64, 64], 64), 64);
    expect(a[32 * 64 + 32]).toBe(255);
    expect(a[2 * 64 + 2]).toBe(0);
  });
});
