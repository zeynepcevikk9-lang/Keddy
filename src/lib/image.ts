import { accessoryById, svgDataUrl, type Worn } from './accessories';
import { logoSvg } from './logo';
import { SMALL_SIDE } from './smallPhoto';
import { drawSkyline, SKYLINE_H, SKYLINE_W } from './skyline';

// Fotoğraf tarayıcıda küçültülür ve yeniden kodlanır: bu EXIF (GPS dahil) bilgisini de siler.
export async function loadImage(src: Blob | string): Promise<HTMLImageElement> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

const PHOTO_SIDE = 1280;
const PHOTO_QUALITY = 0.82;

export async function resizePhoto(file: Blob): Promise<Blob> {
  const img = await loadImage(file);
  return shrink(img, img.naturalWidth, img.naturalHeight);
}

/** Kart ve harita rozeti için küçük kopya. */
export async function smallPhoto(photo: Blob): Promise<Blob> {
  const img = await loadImage(photo);
  return shrink(img, img.naturalWidth, img.naturalHeight, SMALL_SIDE, 0.75);
}

/** Vizördeki kare, tek seferde kayıt boyutunda (önce büyük JPEG yapıp yeniden açıp küçültmek beklettiriyordu). */
export function framePhoto(video: HTMLVideoElement): Promise<Blob> {
  return shrink(video, video.videoWidth, video.videoHeight);
}

function shrink(img: CanvasImageSource, fullW: number, fullH: number, side = PHOTO_SIDE, quality = PHOTO_QUALITY): Promise<Blob> {
  const scale = Math.min(1, side / Math.max(fullW, fullH));
  const w = Math.round(fullW * scale);
  const h = Math.round(fullH * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return canvasToBlob(canvas, 'image/jpeg', quality);
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality),
  );
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** Keddy logosunu (kedi başı) tuvale çizer; sol üst köşe (x, y). */
export async function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const im = await loadImage(svgDataUrl(logoSvg()));
  ctx.drawImage(im, x, y, size, size);
}

/** Aksesuarları fotoğraf karesine çizer (konumlar karenin yüzdesi, merkez noktası). */
async function drawAccessories(ctx: CanvasRenderingContext2D, worn: Worn[], x: number, y: number, side: number) {
  for (const w of worn) {
    const def = accessoryById(w.id);
    if (!def) continue;
    const im = await loadImage(svgDataUrl(def.svg));
    const aw = (w.size / 100) * side;
    const ah = aw * def.aspect;
    ctx.save();
    ctx.translate(x + (w.x / 100) * side, y + (w.y / 100) * side);
    ctx.rotate(((w.rot ?? 0) * Math.PI) / 180);
    ctx.drawImage(im, -aw / 2, -ah / 2, aw, ah);
    ctx.restore();
  }
}

// Açık İstanbul teması (styles.css ile aynı): kahve metin, kiremit, taş.
const INK = '#35261F';
const PRIMARY = '#98402B'; // kiremit
const MIST = '#EBE3D6';
const PAPER = '#F8F2E7';
const MUTED = '#66544A';
const SERIF = '"DM Serif Display", Georgia, serif';
const SANS = '"DM Sans Variable", "DM Sans", system-ui, sans-serif';

/** Tuvale yazmadan önce sayfanın yazı tiplerinin yüklenmesini bekle (yoksa yedek yazı tipiyle çizilir). */
async function ensureFonts() {
  try {
    await Promise.all([document.fonts.load(`400 40px ${SERIF}`), document.fonts.load(`500 40px ${SANS}`), document.fonts.load(`700 40px ${SANS}`)]);
  } catch {
    /* çevrimdışı: yedek yazı tipi */
  }
}

/** Paylaşım kartı görseli (1080×1350): Boğaz sisi zemin, beyaz kart, altta İstanbul silueti. */
export async function renderShareCard(opts: {
  photoUrl: string;
  name: string;
  area: string;
  quote: string;
  badge: string;
  footer: string;
  accessories?: Worn[];
}): Promise<Blob> {
  const img = await loadImage(opts.photoUrl);
  await ensureFonts();
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PAPER);
  bg.addColorStop(1, MIST);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // altta İstanbul silueti (kartın arkasında, kenarlardan görünür)
  const skyW = W + 40;
  drawSkyline(ctx, -20, H - (skyW * SKYLINE_H) / SKYLINE_W, skyW, { land: '#E8D9C4', water: '#E2CFB5', stroke: '#E2CFB5' });

  const cardX = 140, cardY = 64, cardW = 800, cardH = 1036;
  ctx.save();
  ctx.shadowColor = 'rgba(43,38,34,.14)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardW, [32, 32, 0, 0]);
  ctx.clip();
  drawCover(ctx, img, cardX, cardY, cardW, cardW);
  await drawAccessories(ctx, opts.accessories ?? [], cardX, cardY, cardW);
  ctx.restore();

  if (opts.badge) {
    ctx.font = `500 30px ${SANS}`;
    const bw = ctx.measureText(opts.badge).width + 44;
    ctx.fillStyle = PRIMARY;
    ctx.beginPath();
    ctx.roundRect(cardX + 28, cardY + 28, bw, 54, 27);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(opts.badge, cardX + 50, cardY + 66);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `400 80px ${SERIF}`;
  ctx.fillText(opts.name, cardX + 44, cardY + cardW + 92, cardW - 300);
  ctx.font = `500 30px ${SANS}`;
  ctx.fillStyle = PRIMARY;
  ctx.textAlign = 'right';
  ctx.fillText(opts.area, cardX + cardW - 44, cardY + cardW + 88, 260);
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `400 32px ${SANS}`;
  wrapLines(ctx, `“${opts.quote}”`, cardW - 88)
    .slice(0, 2)
    .forEach((l, i) => ctx.fillText(l, cardX + 44, cardY + cardW + 146 + i * 42));

  // marka: kartın sağ altında küçük turkuaz yazı ve logo
  ctx.fillStyle = PRIMARY;
  ctx.font = `400 34px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText(opts.footer, cardX + cardW - 40, cardY + cardH - 28);
  const fw = ctx.measureText(opts.footer).width;
  await drawLogo(ctx, cardX + cardW - 40 - fw - 52, cardY + cardH - 70, 46);
  return canvasToBlob(c, 'image/png');
}

export async function shareOrDownload(blob: Blob, filename: string, text?: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'downloaded';
}
