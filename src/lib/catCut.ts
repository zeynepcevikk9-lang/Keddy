// Fotoğraftaki kediyi arka plandan keser (çıkartma için). Her şey telefonda olur, fotoğraf sunucuya gitmez.
//
// İki küçük model birlikte çalışır (ikisi de Google MediaPipe, Apache 2.0, public/models/):
//  1. cat-find (DeepLab v3, ~0,8 MB) kedinin kabaca nerede olduğunu bulur; sınırları bulanıktır.
//  2. cat-cut (MagicTouch, ~3,3 MB) kendisine gösterilen noktadaki nesneyi temiz keser; ama neyin kedi olduğunu bilmez.
// İkisi aynı yeri göstermiyorsa kesim güvenilmezdir: kullanıcıdan kediye dokunması istenir, nokta ondan gelir.
//
// Bu dosya modelden bağımsızdır: tarayıcı WebGL ile (catCutRun.ts), ölçüm betiği (scripts/sticker-bench) Node ile çağırır.
import type { Box } from './catDetect';

export type Point = [x: number, y: number];
export type Models = {
  /** Karede kedi olasılığı: FIND×FIND, 0-1. */
  find: (box: Box) => Promise<Float32Array>;
  /** Karedeki `at` noktasında duran nesnenin maskesi: MASK×MASK, 0-1. Nokta ve kare fotoğraf pikselinde. */
  segment: (box: Box, at: Point) => Promise<Float32Array>;
};
/** Kesim: maske, `box` karesine gerilmiş MASK×MASK görüntüdür. */
export type Cut = { box: Box; mask: Float32Array };
/** `score`: iki modelin uyumu (0-1). */
export type AutoCut = Cut & { score: number; sure: boolean };

/** DeepLab giriş ve çıkış boyu. */
export const FIND = 257;
/** MagicTouch giriş ve çıkış boyu. */
export const MASK = 512;
/** Kaba kedi haritasının boyu (fotoğraf bu kareye gerilir). */
const MAP = 192;
/**
 * İki modelin uyumu bunun altındaysa kullanıcıya kediye dokunması söylenir. Ölçüm: scripts/sticker-bench/README.md
 */
export const MIN_SCORE = 0.6;
/** Uyum bunu geçerse küçük karelere hiç bakılmaz (yakın kedilerde iş burada biter). */
const EASY_SCORE = 0.7;
/** Fotoğrafın bu kadarından küçük kesim boş sayılır. */
const MIN_AREA = 0.002;

/** Haritadan 0-1 koordinatta ara değer (bilineer). */
function sample(m: ArrayLike<number>, w: number, h: number, fx: number, fy: number): number {
  const x = Math.min(w - 1, Math.max(0, fx * w - 0.5));
  const y = Math.min(h - 1, Math.max(0, fy * h - 0.5));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const dx = x - x0;
  const dy = y - y0;
  return (m[y0 * w + x0] * (1 - dx) + m[y0 * w + x1] * dx) * (1 - dy) + (m[y1 * w + x0] * (1 - dx) + m[y1 * w + x1] * dx) * dy;
}

/** Maskenin (≥ 0,5) bağlı parçalarını numaralar; `area[id]` parçanın piksel sayısıdır (0 = boş yer). */
function parts(mask: ArrayLike<number>, size: number): { label: Int32Array; area: number[] } {
  const label = new Int32Array(size * size);
  const area = [0];
  const stack: number[] = [];
  const visit = (q: number, id: number) => {
    if (label[q] || mask[q] < 0.5) return;
    label[q] = id;
    stack.push(q);
  };
  for (let i = 0; i < label.length; i++) {
    if (label[i] || mask[i] < 0.5) continue;
    const id = area.push(0) - 1;
    visit(i, id);
    while (stack.length) {
      const p = stack.pop()!;
      area[id]++;
      if (p % size > 0) visit(p - 1, id);
      if (p % size < size - 1) visit(p + 1, id);
      if (p >= size) visit(p - size, id);
      if (p < size * (size - 1)) visit(p + size, id);
    }
  }
  return { label, area };
}

function biggestPart(mask: ArrayLike<number>, size: number): Float32Array | null {
  const { label, area } = parts(mask, size);
  const id = area.indexOf(Math.max(...area));
  return id ? Float32Array.from(label, (l) => (l === id ? 1 : 0)) : null;
}

/**
 * Yalnızca bir parçayı bırakır: noktanın içinde (ya da en yakınında) durduğu bağlı parça.
 * Komşu kedi, sandalye ayağı gibi kopuk parçalar silinir.
 */
export function keepPart(mask: Float32Array, size: number, x: number, y: number): Float32Array {
  const { label, area } = parts(mask, size);
  const biggest = Math.max(...area);
  if (!biggest) return new Float32Array(mask.length);
  let keep = 0;
  let near = Infinity;
  for (let i = 0; i < label.length; i++) {
    if (!label[i] || area[label[i]] < biggest * 0.1) continue; // kırıntıya takılma
    const d = Math.hypot((i % size) - x, Math.floor(i / size) - y);
    if (d < near) {
      near = d;
      keep = label[i];
    }
  }
  // Kenar yumuşaklığı kalsın: seçilen parçanın 2 piksel çevresindeki yarı saydam pikseller de alınır.
  const out = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (label[i] === keep) out[i] = mask[i];
    else if (!label[i] && mask[i] > 0.02) {
      const px = i % size;
      const py = Math.floor(i / size);
      search: for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const qx = px + dx;
          const qy = py + dy;
          if (qx >= 0 && qy >= 0 && qx < size && qy < size && label[qy * size + qx] === keep) {
            out[i] = mask[i];
            break search;
          }
        }
    }
  }
  return out;
}

/** Maskenin sınırları (maske pikselinde) ve alanı; boşsa null. */
export function bounds(mask: Float32Array, size: number): { x0: number; y0: number; x1: number; y1: number; area: number } | null {
  let x0 = size, y0 = size, x1 = -1, y1 = -1, area = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (mask[y * size + x] >= 0.5) {
        area++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return area ? { x0, y0, x1: x1 + 1, y1: y1 + 1, area } : null;
}

/** Maskenin en kalın yeri: kenarlardan en uzak iç nokta (iki geçişli uzaklık dönüşümü). */
export function innerPoint(mask: Float32Array, size: number): Point {
  const d = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (mask[i] < 0.5) continue;
      d[i] = 1 + Math.min(x ? d[i - 1] : 0, y ? d[i - size] : 0);
    }
  let best = 0;
  for (let y = size - 1; y >= 0; y--)
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x;
      if (mask[i] < 0.5) continue;
      d[i] = Math.min(d[i], 1 + Math.min(x < size - 1 ? d[i + 1] : 0, y < size - 1 ? d[i + size] : 0));
      if (d[i] > d[best]) best = i;
    }
  return [best % size, Math.floor(best / size)];
}

/** Kısa kenarın k katı boyunda, yarı yarıya üst üste binen kareler. */
export function tiles(W: number, H: number, k: number): Box[] {
  const s = Math.min(W, H) * k;
  const count = (L: number) => Math.max(1, Math.ceil((L - s) / (s / 2) - 1e-6) + 1);
  const nx = count(W);
  const ny = count(H);
  const at = (L: number, i: number, n: number) => (n === 1 ? (L - s) / 2 : (i * (L - s)) / (n - 1));
  return Array.from({ length: nx * ny }, (_, i) => [at(W, i % nx, nx), at(H, Math.floor(i / nx), ny), s, s] as Box);
}

/** Bir karenin kedi olasılıklarını bütün fotoğrafın haritasına işler; üst üste gelen yerde yüksek olan kalır. */
export function addToMap(map: Float32Array, W: number, H: number, box: Box, probs: ArrayLike<number>, size = FIND) {
  for (let y = 0; y < MAP; y++) {
    const fy = (((y + 0.5) / MAP) * H - box[1]) / box[3];
    if (fy < 0 || fy >= 1) continue;
    for (let x = 0; x < MAP; x++) {
      const fx = (((x + 0.5) / MAP) * W - box[0]) / box[2];
      if (fx < 0 || fx >= 1) continue;
      const i = y * MAP + x;
      map[i] = Math.max(map[i], sample(probs, size, size, fx, fy));
    }
  }
}

/** Haritadaki en büyük kedi parçası (0/1) ya da null. Güçlü iz yoksa zayıf ize de bakar. */
export function roughCat(map: Float32Array): Float32Array | null {
  for (const t of [0.5, 0.25]) {
    const on = map.map((v) => (v > t ? 1 : 0));
    const part = biggestPart(on, MAP);
    if (part && part.reduce((a, b) => a + b, 0) >= MIN_AREA * MAP * MAP) return part;
  }
  return null;
}

/** Kaba kedi ile kesimin kesişim/birleşim oranı. */
function agreement(rough: Float32Array, W: number, H: number, cut: Cut): number {
  let inter = 0;
  let union = 0;
  const [bx, by, bw, bh] = cut.box;
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const fx = (((x + 0.5) / MAP) * W - bx) / bw;
      const fy = (((y + 0.5) / MAP) * H - by) / bh;
      const a = rough[y * MAP + x] > 0;
      const b = fx >= 0 && fx < 1 && fy >= 0 && fy < 1 && cut.mask[Math.floor(fy * MASK) * MASK + Math.floor(fx * MASK)] >= 0.5;
      if (a && b) inter++;
      if (a || b) union++;
    }
  return union ? inter / union : 0;
}

/** Maskenin fotoğraftaki çerçevesi, uzun kenarının `pad` katı payla; kesim boşsa null. */
export function boxAround({ box, mask }: Cut, size: number, W: number, H: number, pad: number): Box | null {
  const b = bounds(mask, size);
  const [bx, by, bw, bh] = box;
  if (!b || (b.area / (size * size)) * bw * bh < MIN_AREA * W * H) return null;
  const w = ((b.x1 - b.x0) / size) * bw;
  const h = ((b.y1 - b.y0) / size) * bh;
  const p = Math.max(w, h) * pad;
  const x0 = Math.max(0, bx + (b.x0 / size) * bw - p);
  const y0 = Math.max(0, by + (b.y0 / size) * bh - p);
  return [x0, y0, Math.min(W, bx + (b.x1 / size) * bw + p) - x0, Math.min(H, by + (b.y1 / size) * bh + p) - y0];
}

async function cutAt(m: Models, box: Box, at: Point): Promise<Cut> {
  const raw = await m.segment(box, at);
  return { box, mask: keepPart(raw, MASK, ((at[0] - box[0]) / box[2]) * MASK, ((at[1] - box[1]) / box[3]) * MASK) };
}

/** Kediyi kendi bulup keser. Hiç iz yoksa null, iki model anlaşamıyorsa `sure: false`. */
export async function cutCat(m: Models, W: number, H: number): Promise<AutoCut | null> {
  const map = new Float32Array(MAP * MAP);
  const full: Box = [0, 0, W, H];
  let best: AutoCut | null = null;
  // Önce bütün fotoğraf ve büyük kareler; kedi küçükse ya da kesim tutmadıysa daha yakından bak.
  for (const boxes of [[full, ...tiles(W, H, 1)], tiles(W, H, 0.6)]) {
    for (const box of boxes) addToMap(map, W, H, box, await m.find(box));
    const rough = roughCat(map);
    if (!rough) continue;
    const [ix, iy] = innerPoint(rough, MAP);
    const at: Point = [((ix + 0.5) / MAP) * W, ((iy + 0.5) / MAP) * H];
    const near = boxAround({ box: full, mask: rough }, MAP, W, H, 0.25) ?? full;
    best = null; // harita değişti: eski uyum puanı artık karşılaştırılamaz
    for (const box of [near, full]) {
      const cut = await cutAt(m, box, at);
      const score = agreement(rough, W, H, cut);
      if ((!best || score > best.score) && boxAround(cut, MASK, W, H, 0)) best = { ...cut, score, sure: score >= MIN_SCORE };
      if (score >= EASY_SCORE) break;
    }
    if (best && best.score >= EASY_SCORE) break;
  }
  return best;
}

/** Kullanıcının dokunduğu yerdeki kediyi keser: önce bütün fotoğrafta, sonra bulduğunun yakınında. */
export async function cutCatAt(m: Models, W: number, H: number, at: Point): Promise<Cut | null> {
  const S = Math.min(W, H) * 0.6;
  const clamp = (v: number, L: number) => Math.min(Math.max(v - S / 2, 0), L - S);
  for (const box of [[0, 0, W, H], [clamp(at[0], W), clamp(at[1], H), S, S]] as Box[]) {
    const cut = await cutAt(m, box, at);
    const near = boxAround(cut, MASK, W, H, 0.2);
    if (!near) continue;
    if (near[2] * near[3] > box[2] * box[3] * 0.8) return cut; // zaten yakın
    const fine = await cutAt(m, near, at);
    return boxAround(fine, MASK, W, H, 0) ? fine : cut;
  }
  return null;
}
