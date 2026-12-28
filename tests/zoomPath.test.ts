import { describe, expect, it } from 'vitest';
import { zoomEase, zoomFrame } from '../src/lib/zoomPath';

describe('harita zum geçişi', () => {
  it('eğri 0 ile başlar, 1 ile biter ve hep artar', () => {
    expect(zoomEase(0)).toBe(0);
    expect(zoomEase(1)).toBe(1);
    const v = Array.from({ length: 21 }, (_, i) => zoomEase(i / 20));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
  });

  it('eski yerden başlar, hedefte biter', () => {
    const [from, to] = [{ x: 100, y: 200 }, { x: 160, y: 180 }];
    expect(zoomFrame(from, to, 0.5, 0)).toEqual({ ...from, scale: 1 });
    expect(zoomFrame(from, to, 0.5, 1)).toEqual({ ...to, scale: 0.5 });
  });

  it('bir nokta ekranda Leaflet işaretiyle aynı düz yolu izler', () => {
    const [from, to, pin, scale] = [{ x: 100, y: 200 }, { x: 160, y: 180 }, { x: 40, y: 260 }, 0.25];
    for (const f of [0.2, 0.5, 0.8]) {
      const p = zoomFrame(from, to, scale, f);
      const marker = (1 - f) * (pin.x - from.x) + f * (pin.x - to.x) * scale;
      expect((pin.x - p.x) * p.scale).toBeCloseTo(marker, 6);
    }
  });
});
