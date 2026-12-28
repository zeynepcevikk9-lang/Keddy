/** Leaflet'in yakınlaştırma geçişi: .25 sn, cubic-bezier(0,0,.25,1) (leaflet.css, .leaflet-zoom-anim). */
export const ZOOM_MS = 250;

/** Aynı eğrinin değeri: geçen süre payından (0-1) ilerleme payı. */
export function zoomEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // x(u) = .75·u²(1-u) + u³ artan bir eğridir; u ikiye bölerek bulunur.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const u = (lo + hi) / 2;
    if (0.75 * u * u * (1 - u) + u ** 3 < t) lo = u;
    else hi = u;
  }
  const u = (lo + hi) / 2;
  return 3 * u * u * (1 - u) + u ** 3;
}

type Pt = { x: number; y: number };
/**
 * Geçişin `f` anında haritanın ortası ve ölçeği. Leaflet işaretleri düz çizgide kaydırır;
 * altlık da aynı yolu izlesin ki kediler haritanın üstünde kaymasın.
 * `from` ve `to` başlangıç zumunun pikselleridir, `scale` hedef ölçek (uzaklaşırken 1'den küçük).
 */
export function zoomFrame(from: Pt, to: Pt, scale: number, f: number): Pt & { scale: number } {
  const a = 1 - f;
  const b = f * scale;
  return { x: (a * from.x + b * to.x) / (a + b), y: (a * from.y + b * to.y) / (a + b), scale: a + b };
}
