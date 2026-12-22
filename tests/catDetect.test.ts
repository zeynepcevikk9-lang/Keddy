import { describe, expect, it } from 'vitest';
import {
  CAT_CLASSES,
  CAT_THRESHOLD,
  type Infer,
  type View,
  catScoreFromLogits,
  scanForCat,
  verdictOf,
  verifyViews,
  windows,
  zoomBox,
} from '../src/lib/catDetect';

describe('catScoreFromLogits', () => {
  it('kedi sınıfı öndeyse yüksek skor verir (1001 çıktı, 0 = arka plan)', () => {
    const l = new Float32Array(1001);
    l[CAT_CLASSES[0] + 1] = 12;
    expect(catScoreFromLogits(l)).toBeGreaterThan(0.9);
  });
  it('başka sınıf öndeyse düşük skor verir', () => {
    const l = new Float32Array(1001);
    l[700] = 12; // kedi olmayan bir sınıf
    expect(catScoreFromLogits(l)).toBeLessThan(CAT_THRESHOLD);
  });
  it('kedi sınıflarını toplar', () => {
    const l = new Float32Array(1000).fill(-20);
    for (const c of CAT_CLASSES) l[c] = 5;
    expect(catScoreFromLogits(l)).toBeCloseTo(1, 3);
  });
});

describe('windows', () => {
  it('önce bütün fotoğrafa bakar', () => {
    expect(windows(1200, 900)[0]).toEqual([0, 0, 1200, 900]);
  });
  it('bütün kareler fotoğrafın içinde kalır ve kare biçimlidir', () => {
    for (const [W, H] of [[1200, 900], [344, 754], [1280, 1280]]) {
      const ws = windows(W, H).slice(1);
      expect(ws.length).toBeGreaterThan(3);
      for (const [x, y, w, h] of ws) {
        expect(w).toBe(h);
        expect(x).toBeGreaterThanOrEqual(-1e-6);
        expect(y).toBeGreaterThanOrEqual(-1e-6);
        expect(x + w).toBeLessThanOrEqual(W + 1e-6);
        expect(y + h).toBeLessThanOrEqual(H + 1e-6);
      }
    }
  });
  it('küçük karelerle fotoğrafın her köşesine bakar', () => {
    const ws = windows(1200, 900);
    const small = ws.filter(([, , w]) => Math.abs(w - 360) < 1);
    expect(small.some(([x, y]) => x === 0 && y === 0)).toBe(true);
    expect(small.some(([x, y, w, h]) => Math.abs(x + w - 1200) < 1 && Math.abs(y + h - 900) < 1)).toBe(true);
  });
});

describe('zoomBox ve verifyViews', () => {
  it('yakın ve uzak kareler merkezi korur ve fotoğrafın içinde kalır', () => {
    for (const k of [0.8, 1.25, 3]) {
      const [x, y, w, h] = zoomBox([900, 600, 300, 300], k, 1200, 900);
      expect(w).toBe(h);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(1200 + 1e-6);
      expect(y + h).toBeLessThanOrEqual(900 + 1e-6);
    }
    expect(zoomBox([100, 100, 200, 200], 0.8, 1200, 900)).toEqual([120, 120, 160, 160]);
  });
  it('yakın, uzak ve ayna bakışı verir', () => {
    const v = verifyViews([100, 100, 200, 200], 1200, 900);
    expect(v).toHaveLength(3);
    expect(v.filter((x) => x.flip)).toHaveLength(1);
  });
});

describe('verdictOf', () => {
  it('üç kademe', () => {
    expect(verdictOf(CAT_THRESHOLD, 0.9)).toBe('cat');
    expect(verdictOf(0.1, 0.3)).toBe('unsure');
    expect(verdictOf(0.01, 0.09)).toBe('unsure');
    expect(verdictOf(0.01, 0.03)).toBe('notcat');
  });
});

/** Sahte model: bir kare verilen bölgeye ne kadar oturuyorsa o kadar kedi skoru. */
function fakeModel(score: (v: View) => number): Infer & { calls: number } {
  const f = (async (views: View[]) => {
    f.calls += views.length;
    return views.map(score);
  }) as Infer & { calls: number };
  f.calls = 0;
  return f;
}
const overlaps = ([x, y, w, h]: View['box'], [cx, cy]: [number, number]) => cx >= x && cx <= x + w && cy >= y && cy <= y + h;

describe('scanForCat', () => {
  it('her bakışta kedi görünen fotoğrafı kabul eder ve erken biter', async () => {
    const m = fakeModel(() => 0.8);
    const r = await scanForCat(1200, 900, m);
    expect(r.verdict).toBe('cat');
    expect(r.isCat).toBe(true);
    expect(m.calls).toBeLessThan(windows(1200, 900).length);
  });
  it('tek bir karede parlayan ama doğrulamada sönen sonucu kabul etmez (ayak, simit)', async () => {
    const spike = windows(1200, 900)[7];
    const m = fakeModel((v) => (!v.flip && v.box.every((n, i) => n === spike[i]) ? 0.6 : 0.02));
    const r = await scanForCat(1200, 900, m);
    expect(r.verdict).not.toBe('cat');
    expect(r.raw).toBeCloseTo(0.6);
  });
  it('küçük ama gerçek kediyi (yakın/uzak/ayna hepsinde) bulur', async () => {
    const m = fakeModel((v) => (overlaps(v.box, [1000, 750]) && v.box[2] < 700 ? 0.45 : 0.01));
    expect((await scanForCat(1200, 900, m)).verdict).toBe('cat');
  });
  it('hiçbir yerde kedi yoksa "kedi yok" der', async () => {
    const r = await scanForCat(1200, 900, fakeModel(() => 0.01));
    expect(r.verdict).toBe('notcat');
  });
  it('zayıf izde "emin değilim" der', async () => {
    const r = await scanForCat(1200, 900, fakeModel((v) => (overlaps(v.box, [300, 300]) ? 0.12 : 0.01)));
    expect(r.verdict).toBe('unsure');
  });
});
