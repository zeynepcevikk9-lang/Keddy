// Kendi çizdiğimiz İstanbul silueti (lisans sorunu yok): Galata Kulesi, yamaç evleri,
// Boğaz Köprüsü, Kız Kulesi, vapur ve martılar (cami yok). Tek SVG yol dizesi olarak üretilir;
// hem React SVG'lerinde, hem açılış animasyonunda (vite.config.ts index.html'e basar),
// hem de tuval (Path2D) çizimlerinde (paylaşım kartı, kartpostal) aynı çizim kullanılır.
//
// Görünüm kutusu: 0 0 640 140. Kara ve yapılar GROUND (118) çizgisine oturur,
// altında Boğaz suyu, vapur ve Kız Kulesi var. Bütün alt yollar saat yönünde çizilir
// (nonzero dolgu, üst üste binen parçalar delik açmaz).

export const SKYLINE_VIEWBOX = '0 0 640 140';
export const SKYLINE_W = 640;
export const SKYLINE_H = 140;
export const G = 118;

const n = (v: number) => Math.round(v * 10) / 10;
export const rect = (x0: number, y0: number, x1: number, y1: number) => `M${n(x0)} ${n(y1)}V${n(y0)}H${n(x1)}V${n(y1)}Z`;
export const tri = (x0: number, base: number, apex: number, x1: number) => `M${n(x0)} ${n(base)}L${n((x0 + x1) / 2)} ${n(apex)}L${n(x1)} ${n(base)}Z`;
/** Taban çizgisine oturan yarım elips (Kız Kulesi adacığı gibi alçak tümsekler). */
export const mound = (cx: number, base: number, rx: number, ry: number) => `M${n(cx - rx)} ${n(base)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx + rx)} ${n(base)}Z`;

export function galata(x: number) {
  return [
    `M${x - 11} ${G}L${x - 9} 56H${x + 9}L${x + 11} ${G}Z`, // hafif daralan gövde
    rect(x - 13, 50, x + 13, 56), // seyir terası
    rect(x - 10, 40, x + 10, 50),
    tri(x - 12, 41, 12, x + 12), // külah
    rect(x - 0.5, 6, x + 0.5, 12),
  ].join('');
}

/** Boğaz Köprüsü: iki ayak, sarkan ana kablo ve tabliye. */
export function bridge(x0: number, x1: number) {
  const w = x1 - x0;
  const p1 = x0 + w * 0.18;
  const p2 = x1 - w * 0.18;
  const top = 64;
  const deck = 96;
  const cable = (a: number, b: number, sag: number) =>
    `M${n(a)} ${n(top)}Q${n((a + b) / 2)} ${n(deck + sag)} ${n(b)} ${n(top)}L${n(b)} ${n(top + 2.4)}Q${n((a + b) / 2)} ${n(deck + sag + 2.4)} ${n(a)} ${n(top + 2.4)}Z`;
  return [
    rect(p1 - 2.5, top, p1 + 2.5, G), // ayaklar
    rect(p2 - 2.5, top, p2 + 2.5, G),
    rect(p1 - 4, top + 8, p1 + 4, top + 10),
    rect(p2 - 4, top + 8, p2 + 4, top + 10),
    rect(x0, deck, x1, deck + 3.5), // tabliye
    cable(p1, p2, -4),
    `M${n(x0)} ${n(deck)}Q${n((x0 + p1) / 2)} ${n((deck + top) / 2 + 6)} ${n(p1)} ${n(top)}L${n(p1)} ${n(top + 2.4)}Q${n((x0 + p1) / 2)} ${n((deck + top) / 2 + 8)} ${n(x0)} ${n(deck + 2)}Z`,
    `M${n(p2)} ${n(top)}Q${n((p2 + x1) / 2)} ${n((deck + top) / 2 + 6)} ${n(x1)} ${n(deck)}L${n(x1)} ${n(deck + 2)}Q${n((p2 + x1) / 2)} ${n((deck + top) / 2 + 8)} ${n(p2)} ${n(top + 2.4)}Z`,
  ].join('');
}

/** Kız Kulesi: adacık, taş gövde, sivri çatı ve yanındaki ince fener kulesi. */
export function maidensTower(x: number) {
  return [
    mound(x, 127, 16, 4), // adacık
    rect(x - 7, 104, x + 7, 127),
    rect(x - 10, 100, x + 10, 104),
    tri(x - 8, 100, 88, x + 8), // sivri çatı
    rect(x + 10, 106, x + 15, 127), // fener kulesi
    tri(x + 9.5, 106, 96, x + 15.5),
  ].join('');
}

/** Yamaç ve eski İstanbul evleri (kırma çatılı küçük kutular). */
export function houses(x0: number, x1: number, seed: number) {
  const out: string[] = [];
  let x = x0;
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  while (x < x1) {
    const w = 9 + rnd() * 9;
    const h = 7 + rnd() * 9;
    const xe = Math.min(x + w, x1);
    out.push(rect(x, G - h, xe, G), tri(x - 1, G - h, G - h - 4, xe + 1));
    x = xe + 1.5;
  }
  return out.join('');
}

/** Kara, yapılar ve evler: tek dolgu rengiyle çizilir. */
export const SKYLINE_LAND = [
  houses(0, 62, 3),
  galata(80),
  houses(98, 186, 11),
  houses(186, 250, 7),
  bridge(250, 470),
  houses(470, 640, 17),
].join('');

/** Su üstündekiler: Kız Kulesi adacığıyla ve vapur. */
export const SKYLINE_WATER = [
  maidensTower(590),
  // vapur: gövde, yolcu katı, baca
  `M300 125H352L346 132H306Z`,
  rect(308, 119, 344, 125),
  rect(313, 115, 339, 119),
  rect(324, 109, 329, 115),
].join('');

/** Martılar ve su çizgileri: ince çizgiyle (stroke) çizilir. */
export const SKYLINE_STROKES = [
  'M150 40q4-4 8 0q4-4 8 0',
  'M372 26q3-3 6 0q3-3 6 0',
  'M520 56q3-3 6 0q3-3 6 0',
  'M20 128h40M80 134h56M180 128h70M400 132h80M500 127h50',
].join('');

/** Tuval için: siluet yollarını verilen kutuya (x, y, genişlik) ölçekleyip çizer. */
export function drawSkyline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  colors: { land: string; water?: string; stroke?: string },
) {
  const k = width / SKYLINE_W;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = colors.land;
  ctx.fill(new Path2D(SKYLINE_LAND));
  ctx.fillStyle = colors.water ?? colors.land;
  ctx.fill(new Path2D(SKYLINE_WATER));
  if (colors.stroke) {
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(SKYLINE_STROKES));
  }
  ctx.restore();
}

/** Satır içi SVG (açılış ekranı ve testler için). */
export function skylineSvg(attrs = '') {
  return (
    `<svg viewBox="${SKYLINE_VIEWBOX}" ${attrs} aria-hidden="true">` +
    `<path class="sky-land" d="${SKYLINE_LAND}" fill="currentColor"/>` +
    `<path class="sky-water" d="${SKYLINE_WATER}" fill="currentColor"/>` +
    `<path class="sky-lines" d="${SKYLINE_STROKES}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>` +
    `</svg>`
  );
}
