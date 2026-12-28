import { describe, expect, it, vi } from 'vitest';

vi.mock('leaflet', () => ({ default: { latLngBounds: () => ({}) } }));
const { CITY, farthestZoom, PINCH_OPTIONS, zoomButtons, zoomStep } = await import('../src/lib/baseMap');

/** Leaflet gibi davranır: geçiş sürerken gelen setZoom'u yok sayar. */
function fakeMap(zoom: number) {
  const on: Record<string, (() => void)[]> = {};
  const touch: (() => void)[] = [];
  const map = {
    _animatingZoom: false,
    next: zoom,
    getZoom: () => zoom,
    getMinZoom: () => 11,
    getMaxZoom: () => 19,
    getContainer: () => ({ addEventListener: (_: string, f: () => void) => touch.push(f) }),
    on: (e: string, f: () => void) => (on[e] ??= []).push(f),
    setZoom(z: number) {
      if (map._animatingZoom) return;
      map._animatingZoom = true;
      map.next = z;
    },
    /** Süren geçişi bitirir. */
    finish() {
      if (!map._animatingZoom) return false;
      map._animatingZoom = false;
      zoom = map.next;
      on.zoomend.forEach((f) => f());
      return true;
    },
    touch: () => touch.forEach((f) => f()),
  };
  return map;
}

describe('harita küçültme', () => {
  it('parmağın bıraktığı zumda kalır ve sınırda esnemez', () => {
    expect(PINCH_OPTIONS).toMatchObject({ zoomSnap: 0, bounceAtZoomLimits: false });
  });
  it('düğme ara zumdan tam zuma gider, sınırı aşmaz', () => {
    expect(zoomStep(14.68, -1, 11, 19)).toBe(14);
    expect(zoomStep(16, 1, 11, 19)).toBe(17);
    expect(zoomStep(11, -1, 11, 19)).toBe(11);
  });
  it('geçiş sürerken gelen dokunuşlar kaybolmaz', () => {
    const map = fakeMap(16);
    const step = zoomButtons(map as never);
    for (let i = 0; i < 4; i++) step(-1);
    while (map.finish());
    expect(map.getZoom()).toBe(12);
  });
  it('parmak araya girince bekleyen adım iptal olur', () => {
    const map = fakeMap(16);
    const step = zoomButtons(map as never);
    step(-1);
    step(-1);
    map.touch();
    while (map.finish());
    expect(map.getZoom()).toBe(15);
  });
});

describe('en uzak zum', () => {
  const widthPx = (z: number) => ((CITY.east - CITY.west) / 360) * 256 * 2 ** z;
  it("telefonda ve masaüstünde İstanbul'un tamamı ekrana sığar, gereğinden fazla küçülmez", () => {
    for (const [w, h] of [[320, 568], [390, 664], [390, 844], [430, 932], [560, 800]]) {
      const px = widthPx(farthestZoom(w, h));
      expect(px).toBeLessThanOrEqual(w);
      expect(px).toBeGreaterThan(w * 0.75);
    }
  });
  it('çok geniş ekranda da eskisinden (11) yakında durmaz', () => {
    expect(farthestZoom(6000, 5000)).toBe(11);
  });
});
