import { accessoryById, svgDataUrl, type Worn } from './accessories';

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

export async function resizePhoto(file: Blob, maxSide = 1280, quality = 0.82): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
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

/** Aksesuarları fotoğraf karesine çizer (konumlar karenin yüzdesi, merkez noktası). */
async function drawAccessories(ctx: CanvasRenderingContext2D, worn: Worn[], x: number, y: number, side: number) {
  for (const w of worn) {
    const def = accessoryById(w.id);
    if (!def) continue;
    const im = await loadImage(svgDataUrl(def.svg));
    const aw = (w.size / 100) * side;
    const ah = aw * def.aspect;
    ctx.drawImage(im, x + (w.x / 100) * side - aw / 2, y + (w.y / 100) * side - ah / 2, aw, ah);
  }
}

const NAVY = '#4A3B63';
const AMBER = '#FFB98A';
const CREAM = '#FFF7EE';

/**
 * Çıkartma: 512×512 WebP, şeffaf arka plan, beyaz kenarlıklı yuvarlak kesilmiş kedi,
 * replik balonu ve küçük Catstanbul işareti.
 * Not: WhatsApp çıkartma kuralları (boyut, dosya sınırı, paket) yayından önce güncel belgeden doğrulanmalı.
 */
export async function renderSticker(photoUrl: string, quote: string): Promise<Blob> {
  const img = await loadImage(photoUrl);
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  // kedi: yuvarlak, beyaz kenar
  const cx = 256, cy = 300, r = 190;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // replik balonu
  ctx.font = '600 22px Nunito, system-ui, sans-serif';
  const lines = wrapLines(ctx, quote, 380).slice(0, 3);
  const bh = 24 + lines.length * 28;
  const bx = 40, by = 12, bw = 432;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22);
  ctx.moveTo(230, by + bh);
  ctx.lineTo(256, by + bh + 26);
  ctx.lineTo(282, by + bh);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillRect(232, by + bh - 4, 48, 6);
  ctx.fillStyle = NAVY;
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, 256, by + 38 + i * 28));

  // küçük işaret
  ctx.font = '700 18px Fredoka, Nunito, sans-serif';
  const tag = 'Catstanbul';
  const tw = ctx.measureText(tag).width + 24;
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.roundRect(S - tw - 16, S - 44, tw, 32, 16);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillText(tag, S - 16 - tw / 2, S - 22);

  // WhatsApp için küçük dosya: kaliteyi düşürerek ~100 KB altına in
  let q = 0.9;
  let blob = await canvasToBlob(c, 'image/webp', q);
  while (blob.size > 100 * 1024 && q > 0.4) {
    q -= 0.1;
    blob = await canvasToBlob(c, 'image/webp', q);
  }
  return blob;
}

/** Paylaşım kartı görseli (1080×1350, ekran görüntüsü gibi paylaşılmak için). */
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
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);

  const cardX = 110, cardY = 90, cardW = 860, cardH = 1170;
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.roundRect(cardX - 12, cardY - 12, cardW + 24, cardH + 24, 72);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 62);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardW, [62, 62, 0, 0]);
  ctx.clip();
  drawCover(ctx, img, cardX, cardY, cardW, cardW);
  await drawAccessories(ctx, opts.accessories ?? [], cardX, cardY, cardW);
  ctx.restore();

  ctx.font = '600 34px Nunito, system-ui, sans-serif';
  const bw = ctx.measureText(opts.badge).width + 48;
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.roundRect(cardX + 32, cardY + 32, bw, 60, 30);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'left';
  ctx.fillText(opts.badge, cardX + 56, cardY + 74);

  ctx.fillStyle = NAVY;
  ctx.font = '700 78px Fredoka, Nunito, sans-serif';
  ctx.fillText(opts.name, cardX + 48, cardY + cardW + 100);
  ctx.font = '400 32px Nunito, system-ui, sans-serif';
  ctx.fillStyle = '#5A5844';
  ctx.textAlign = 'right';
  ctx.fillText(opts.area, cardX + cardW - 48, cardY + cardW + 98);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#26233A';
  ctx.font = '400 38px Nunito, system-ui, sans-serif';
  wrapLines(ctx, `“${opts.quote}”`, cardW - 96)
    .slice(0, 4)
    .forEach((l, i) => ctx.fillText(l, cardX + 48, cardY + cardW + 168 + i * 50));

  ctx.fillStyle = CREAM;
  ctx.font = '700 36px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.footer, W / 2, H - 28);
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
