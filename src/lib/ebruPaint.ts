// Ebru desenini bir kez hesaplayıp resme çeviren çizici.
//
// Eskiden desen canlı bir SVG süzgeciydi (feTurbulence + feDisplacementMap). Tarayıcı bu süzgeci kart her
// yeniden çizildiğinde (ışık geçişi, eğilme, açılış) baştan hesaplıyor, kart açılırken telefonu yoruyordu.
// Buradaki gürültü, SVG ölçütündeki başvuru algoritmasının aynısıdır: aynı tohum aynı deseni verir,
// yani kedilerin kartları değişmez.

const RAND_M = 2147483647;
const BSIZE = 256;

type Lattice = { sel: Uint16Array; grad: Float64Array };
const lattices = new Map<number, Lattice>();

/** SVG 1.1 feTurbulence başlangıç tablosu (4 kanal). */
function lattice(seed: number): Lattice {
  const known = lattices.get(seed);
  if (known) return known;
  let s = seed <= 0 ? -(seed % (RAND_M - 1)) + 1 : Math.min(seed, RAND_M - 1);
  const next = () => {
    s = 16807 * (s % 127773) - 2836 * Math.floor(s / 127773);
    if (s <= 0) s += RAND_M;
    return s;
  };
  const len = BSIZE + BSIZE + 2;
  const sel = new Uint16Array(len);
  const grad = new Float64Array(4 * len * 2);
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < BSIZE; i++) {
      sel[i] = i;
      const gx = ((next() % (BSIZE * 2)) - BSIZE) / BSIZE;
      const gy = ((next() % (BSIZE * 2)) - BSIZE) / BSIZE;
      const n = Math.hypot(gx, gy) || 1;
      grad[(k * len + i) * 2] = gx / n;
      grad[(k * len + i) * 2 + 1] = gy / n;
    }
  }
  for (let i = BSIZE - 1; i > 0; i--) {
    const j = next() % BSIZE;
    const t = sel[i];
    sel[i] = sel[j];
    sel[j] = t;
  }
  for (let i = 0; i < BSIZE + 2; i++) {
    sel[BSIZE + i] = sel[i];
    for (let k = 0; k < 4; k++) {
      grad[(k * len + BSIZE + i) * 2] = grad[(k * len + i) * 2];
      grad[(k * len + BSIZE + i) * 2 + 1] = grad[(k * len + i) * 2 + 1];
    }
  }
  const made = { sel, grad };
  if (lattices.size > 60) lattices.clear();
  lattices.set(seed, made);
  return made;
}

const LEN = BSIZE + BSIZE + 2;
function noise2({ sel, grad }: Lattice, channel: number, x: number, y: number): number {
  const tx = x + 4096;
  const ty = y + 4096;
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const rx0 = tx - ix;
  const ry0 = ty - iy;
  const i = sel[ix & 255];
  const j = sel[(ix + 1) & 255];
  const by0 = iy & 255;
  const by1 = (iy + 1) & 255;
  const at = channel * LEN;
  const sx = rx0 * rx0 * (3 - 2 * rx0);
  const sy = ry0 * ry0 * (3 - 2 * ry0);
  const g = (n: number, dx: number, dy: number) => dx * grad[(at + n) * 2] + dy * grad[(at + n) * 2 + 1];
  const u0 = g(sel[i + by0], rx0, ry0);
  const v0 = g(sel[j + by0], rx0 - 1, ry0);
  const u1 = g(sel[i + by1], rx0, ry0 - 1);
  const v1 = g(sel[j + by1], rx0 - 1, ry0 - 1);
  const a = u0 + sx * (v0 - u0);
  const b = u1 + sx * (v1 - u1);
  return a + sy * (b - a);
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** feTurbulence'ın bir kanalı (0..1). */
export function turbulence(seed: number, channel: number, x: number, y: number, fx: number, fy: number, octaves: number, fractal: boolean): number {
  const l = lattice(seed);
  let sum = 0;
  let ratio = 1;
  for (let o = 0; o < octaves; o++) {
    const n = noise2(l, channel, x * fx * ratio, y * fy * ratio);
    sum += (fractal ? n : Math.abs(n)) / ratio;
    ratio *= 2;
  }
  return clamp01(fractal ? (sum + 1) / 2 : sum);
}

/** Yumuşak gürültü seyrek bir ızgarada hesaplanır (yalnızca gereken noktalar), aradakiler doğrusal bulunur. */
function field(seed: number, channel: number, fx: number, fy: number, fractal: boolean, step: number, x0: number, y0: number, w: number, h: number) {
  const nx = Math.ceil(w / step) + 2;
  const v = new Float32Array(nx * (Math.ceil(h / step) + 2)).fill(NaN);
  const at = (i: number, j: number) => {
    const p = j * nx + i;
    let n = v[p];
    if (n !== n) n = v[p] = turbulence(seed, channel, x0 + i * step, y0 + j * step, fx, fy, 2, fractal);
    return n;
  };
  return (x: number, y: number) => {
    const gx = (x - x0) / step;
    const gy = (y - y0) / step;
    const i = gx | 0;
    const j = gy | 0;
    const a = gx - i;
    const top = at(i, j) + a * (at(i + 1, j) - at(i, j));
    const bot = at(i, j + 1) + a * (at(i + 1, j + 1) - at(i, j + 1));
    return top + (gy - j) * (bot - top);
  };
}

export type EbruSpec = {
  /** Bant renkleri (#rrggbb) ve kalınlıkları, üstten alta; desen tekrarlanır. */
  bands: { c: string; h: number }[];
  /** Bantların eğimi (derece). */
  angle: number;
  freq: [number, number];
  seed: number;
  combSeed: number;
  /** Yaldız tozu: renk (0..1) ve tohum. */
  fleck?: { rgb: [number, number, number]; seed: number };
};

/** Desenin kendi ölçüsü; kart boyuna CSS ile esner. */
export const EBRU_W = 300;
export const EBRU_H = 420;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Kartta desenin yalnızca kenarı görünür (ortası albüm sayfası): kenar payı, genişliğin/yüksekliğin oranı. */
export const EBRU_RIM = 0.1;

/** Deseni RGBA olarak boyar. `scale` 1: 300×420 piksel, 2: 600×840. `rim`: yalnızca kenar, ortası saydam kalır. */
export function paintEbru(spec: EbruSpec, scale: number, rim = false): Uint8ClampedArray<ArrayBuffer> {
  const w = EBRU_W * scale;
  const h = EBRU_H * scale;
  const out = new Uint8ClampedArray(w * h * 4);
  const total = spec.bands.reduce((a, b) => a + b.h, 0);
  // Bant rengi tablosu: birim başına 4 örnek; kenarlar tek tek ölçeğe göre yeterince keskin kalır.
  const lut = new Uint8Array(total * 4 * 3);
  let at = 0;
  for (const b of spec.bands) {
    const c = rgb(b.c);
    for (let k = 0; k < b.h * 4; k++) lut.set(c, (at + k) * 3);
    at += b.h * 4;
  }
  const rad = (spec.angle * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const [fx, fy] = spec.freq;
  const tr = field(spec.seed, 0, fx, fy, false, 3, -20, -20, EBRU_W + 40, EBRU_H + 40);
  const tg = field(spec.seed, 1, fx, fy, false, 3, -20, -20, EBRU_W + 40, EBRU_H + 40);
  const cr = field(spec.combSeed, 0, 0.05, 0.012, true, 2, 0, 0, EBRU_W, EBRU_H);
  const cg = field(spec.combSeed, 1, 0.05, 0.012, true, 2, 0, 0, EBRU_W, EBRU_H);
  const rimX = Math.round(w * EBRU_RIM);
  const rimY = Math.round(h * EBRU_RIM);
  let o = 0;
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / scale;
    const hollow = rim && j >= rimY && j < h - rimY;
    for (let i = 0; i < w; i++) {
      if (hollow && i === rimX) {
        i = w - rimX;
        o = (j * w + i) * 4;
      }
      const x = (i + 0.5) / scale;
      const qx = x + 26 * (cg(x, y) - 0.5);
      const qy = y + 26 * (cr(x, y) - 0.5);
      const sx = qx + 80 * (tr(qx, qy) - 0.5);
      const sy = qy + 80 * (tg(qx, qy) - 0.5);
      // döndürülmüş desende bant yönündeki konum
      let v = (sy * cos - sx * sin) % total;
      if (v < 0) v += total;
      const c = Math.min(total * 4 - 1, (v * 4) | 0) * 3;
      out[o] = lut[c];
      out[o + 1] = lut[c + 1];
      out[o + 2] = lut[c + 2];
      out[o + 3] = 255;
      if (spec.fleck) {
        const a = clamp01(9 * turbulence(spec.fleck.seed, 3, x, y, 0.85, 0.85, 1, true) - 7.7);
        if (a > 0) for (let k = 0; k < 3; k++) out[o + k] += (255 - out[o + k]) * spec.fleck.rgb[k] * a; // screen karışımı
      }
      o += 4;
    }
  }
  return out;
}
