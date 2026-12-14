// Kendi çizdiğimiz İstanbul silueti (lisans sorunu yok): Galata Kulesi, Ayasofya,
// Sultanahmet Camii, Kız Kulesi, vapur ve martılar. Tek SVG yol dizesi olarak üretilir;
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
/** Taban çizgisine oturan yarım elips kubbe. */
export const dome = (cx: number, base: number, rx: number, ry: number) => `M${n(cx - rx)} ${n(base)}A${n(rx)} ${n(ry)} 0 0 1 ${n(cx + rx)} ${n(base)}Z`;

/** Kalem minare: gövde, iki şerefe, külah ve alem. */
export function minaret(x: number, top: number, base = G, w = 3.6) {
  const h = base - top;
  const capBase = top + Math.min(14, h * 0.2);
  const parts = [rect(x - w / 2, capBase, x + w / 2, base), tri(x - w / 2 - 0.4, capBase, top, x + w / 2 + 0.4), rect(x - 0.3, top - 3, x + 0.3, top)];
  for (const f of [0.42, 0.68]) {
    const y = capBase + (base - capBase) * (1 - f);
    parts.push(rect(x - w / 2 - 1.6, y - 1.6, x + w / 2 + 1.6, y));
  }
  return parts.join('');
}

export function galata(x: number) {
  return [
    `M${x - 11} ${G}L${x - 9} 56H${x + 9}L${x + 11} ${G}Z`, // hafif daralan gövde
    rect(x - 13, 50, x + 13, 56), // seyir terası
    rect(x - 10, 40, x + 10, 50),
    tri(x - 12, 41, 12, x + 12), // külah
    rect(x - 0.5, 6, x + 0.5, 12),
  ].join('');
}

export function hagiaSophia(x: number) {
  return [
    rect(x - 46, 92, x + 46, G),
    rect(x - 56, 99, x - 46, G), // payandalar
    rect(x + 46, 99, x + 56, G),
    dome(x - 30, 92, 15, 10),
    dome(x + 30, 92, 15, 10),
    rect(x - 25, 84, x + 25, 92), // kasnak
    dome(x, 84, 27, 19),
    rect(x - 0.6, 60, x + 0.6, 66),
    minaret(x - 64, 42),
    minaret(x - 50, 50, 99),
    minaret(x + 50, 50, 99),
    minaret(x + 64, 42),
  ].join('');
}

export function blueMosque(x: number) {
  return [
    rect(x - 48, 98, x + 48, G),
    dome(x - 36, 98, 10, 7),
    dome(x + 36, 98, 10, 7),
    dome(x - 20, 92, 14, 10),
    dome(x + 20, 92, 14, 10),
    rect(x - 22, 86, x + 22, 98),
    dome(x, 86, 24, 18),
    rect(x - 0.6, 62, x + 0.6, 68),
    minaret(x - 70, 40),
    minaret(x - 56, 30),
    minaret(x - 42, 46, 98),
    minaret(x + 42, 46, 98),
    minaret(x + 56, 30),
    minaret(x + 70, 40),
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
  hagiaSophia(262),
  houses(330, 358, 5),
  blueMosque(446),
  houses(520, 640, 17),
].join('');

/** Su üstündekiler: Kız Kulesi adacığıyla ve vapur. */
export const SKYLINE_WATER = [
  dome(590, 127, 16, 4), // adacık
  rect(583, 104, 597, 127),
  rect(580, 100, 600, 104),
  dome(590, 100, 6.5, 6),
  rect(600, 108, 606, 127),
  minaret(603, 92, 108, 2.4),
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
