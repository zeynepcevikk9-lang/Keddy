import { describe, expect, it } from 'vitest';
import { CAT_CLASSES, CAT_THRESHOLD, catScoreFromLogits, windows } from '../src/lib/catDetect';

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
