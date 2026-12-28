import { describe, expect, it } from 'vitest';
import { EBRU_H, EBRU_RIM, EBRU_W, type EbruSpec, paintEbru, turbulence } from '../src/lib/ebruPaint';

const spec: EbruSpec = {
  bands: [{ c: '#ff0000', h: 7 }, { c: '#00ff00', h: 9 }],
  angle: 12,
  freq: [0.008, 0.02],
  seed: 42,
  combSeed: 7,
};

describe('ebru deseni', () => {
  it('aynı kedi için hep aynı, başka kedi için farklı', () => {
    expect(paintEbru(spec, 1)).toEqual(paintEbru(spec, 1));
    expect(paintEbru({ ...spec, seed: 43 }, 1)).not.toEqual(paintEbru(spec, 1));
  });
  it('yalnızca verilen renkleri kullanır', () => {
    const px = paintEbru(spec, 1);
    const seen = new Set<string>();
    for (let i = 0; i < px.length; i += 4) seen.add(px.slice(i, i + 4).join());
    expect([...seen].sort()).toEqual(['0,255,0,255', '255,0,0,255']);
  });
  it('kenar deseni tam desenin aynısı, ortası saydam', () => {
    const full = paintEbru(spec, 1);
    const rim = paintEbru(spec, 1, true);
    const rx = Math.round(EBRU_W * EBRU_RIM);
    const ry = Math.round(EBRU_H * EBRU_RIM);
    let wrong = 0;
    for (let y = 0; y < EBRU_H; y++)
      for (let x = 0; x < EBRU_W; x++) {
        const o = (y * EBRU_W + x) * 4;
        const edge = x < rx || x >= EBRU_W - rx || y < ry || y >= EBRU_H - ry;
        for (let k = 0; k < 4; k++) if (rim[o + k] !== (edge ? full[o + k] : 0)) wrong++;
      }
    expect(wrong).toBe(0);
  });
  it('gürültü 0 ile 1 arasında kalır', () => {
    for (let i = 0; i < 500; i++) {
      const v = turbulence(i, i % 4, i * 1.7, i * 2.3, 0.05, 0.012, 2, i % 2 === 0);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
