// WhatsApp tarzı çıkartma: kesilmiş kedi, çevresinde beyaz kenar, şeffaf zemin, 512×512 PNG.
// PNG, çünkü Safari tuvalden WebP üretemiyor ve panoya yalnızca PNG kopyalanabiliyor.
// Üstünde yazı, semt ya da konum yoktur; dosyada da konum bilgisi olmaz (tuvalden yeniden çizilir).
import { boxAround, type Cut, MASK } from './catCut';
import { canvasToBlob } from './image';

export const STICKER = 512;
/** Beyaz kenarın kalınlığı ve onu açık zeminde ayıran ince gri çizgi (piksel). */
const RIM = 10;
const HAIR = 1.5;
const MARGIN = RIM + HAIR + 4;

/** Maskeyi yumuşatıp keskinleştirir (0-255): testere dişi kaybolur, zeminden sızan renk kenardan kırpılır. */
export function edgeAlpha(mask: Float32Array, size: number): Uint8ClampedArray {
  let a = mask;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const before = x - dx < 0 || y - dy < 0 ? a[i] : a[i - dx - dy * size];
        const after = x + dx >= size || y + dy >= size ? a[i] : a[i + dx + dy * size];
        b[i] = (before + 2 * a[i] + after) / 4;
      }
    a = b;
  }
  return Uint8ClampedArray.from(a, (v) => {
    const t = Math.min(1, Math.max(0, (v - 0.4) / 0.35));
    return 255 * t * t * (3 - 2 * t);
  });
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

/** Kesilen kediyi 512×512 şeffaf zemine, beyaz kenarıyla ortalayarak çizer. */
export async function renderSticker(img: HTMLImageElement, cut: Cut): Promise<Blob> {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const cat = boxAround(cut, MASK, W, H, 0);
  if (!cat) throw new Error('empty cut');

  const [maskC, maskX] = canvas(MASK);
  const pixels = maskX.createImageData(MASK, MASK);
  edgeAlpha(cut.mask, MASK).forEach((v, i) => (pixels.data[i * 4 + 3] = v));
  maskX.putImageData(pixels, 0, 0);

  // fotoğraf pikselinden çıkartma pikseline
  const k = (STICKER - 2 * MARGIN) / Math.max(cat[2], cat[3]);
  const ox = (STICKER - cat[2] * k) / 2 - cat[0] * k;
  const oy = (STICKER - cat[3] * k) / 2 - cat[1] * k;
  const [catC, catX] = canvas(STICKER);
  catX.imageSmoothingQuality = 'high';
  catX.drawImage(img, ox, oy, W * k, H * k);
  catX.globalCompositeOperation = 'destination-in';
  catX.drawImage(maskC, ox + cut.box[0] * k, oy + cut.box[1] * k, cut.box[2] * k, cut.box[3] * k);

  // Kenar: silüet, çember boyunca kaydırılarak kalınlaştırılır.
  const [out, ctx] = canvas(STICKER);
  const ring = (color: string, r: number) => {
    const [flat, fx] = canvas(STICKER);
    fx.drawImage(catC, 0, 0);
    fx.globalCompositeOperation = 'source-in';
    fx.fillStyle = color;
    fx.fillRect(0, 0, STICKER, STICKER);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ctx.drawImage(flat, Math.cos(a) * r, Math.sin(a) * r);
      ctx.drawImage(flat, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2);
    }
  };
  ring('#c9c4be', RIM + HAIR);
  ring('#fff', RIM);
  ctx.drawImage(catC, 0, 0);
  return canvasToBlob(out, 'image/png');
}

/** Çıkartmayı panoya koyar; tarayıcı izin vermezse false. */
export async function copySticker(blob: Blob): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export const canCopySticker = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
