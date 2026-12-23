// Haftanın en güzel anları: paylaşılabilir 1080×1920 kart (en çok dört fotoğraf).
import { canvasToBlob, drawLogo, loadImage } from './image';

const PAPER = '#F8F2E7';
const INK = '#35261F';
const INK_2 = '#66544A';
const EMPTY = '#EBE3D6';
const SERIF = "'Playfair Display', Georgia, serif";
const SANS = "'DM Sans Variable', 'DM Sans', system-ui, sans-serif";

export type WeekCardData = {
  title: string;
  period: string;
  line: string; // "3 farklı kedi · 2 semt"
  photos: { url: string; name: string }[];
  footer: string;
};

type Box = { x: number; y: number; w: number; h: number };

/** Fotoğraf sayısına göre yerleşim: hepsi aynı 900×1200 alanı doldurur. */
export function weekLayout(n: number): Box[] {
  const X = 90;
  const Y = 440;
  const W = 900;
  const H = 1200;
  const G = 24;
  const half = (W - G) / 2;
  const rows = (H - G) / 2;
  if (n <= 1) return [{ x: X, y: Y, w: W, h: H }];
  if (n === 2) return [0, 1].map((i) => ({ x: X, y: Y + i * (rows + G), w: W, h: rows }));
  const bottom = [0, 1].map((i) => ({ x: X + i * (half + G), y: Y + rows + G, w: half, h: rows }));
  if (n === 3) return [{ x: X, y: Y, w: W, h: rows }, ...bottom];
  return [...[0, 1].map((i) => ({ x: X + i * (half + G), y: Y, w: half, h: rows })), ...bottom];
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, max: number) {
  let px = start;
  ctx.font = font(px);
  while (ctx.measureText(text).width > max && px > 24) {
    px -= 2;
    ctx.font = font(px);
  }
}

export async function renderWeekCard(d: WeekCardData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`700 64px 'Playfair Display'`), document.fonts.load(`600 40px 'DM Sans Variable'`)]);
  } catch {
    // yazı tipi yüklenemezse sistem yazı tipiyle devam edilir
  }
  const W = 1080;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = 1920;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, c.height);
  ctx.fillStyle = INK;
  fitText(ctx, d.title, (px) => `700 ${px}px ${SERIF}`, 84, W - 180);
  ctx.fillText(d.title, 90, 260);
  ctx.fillStyle = INK_2;
  fitText(ctx, `${d.period} · ${d.line}`, (px) => `500 ${px}px ${SANS}`, 40, W - 180);
  ctx.fillText(`${d.period} · ${d.line}`, 90, 340);

  const photos = d.photos.slice(0, 4);
  const boxes = weekLayout(photos.length);
  for (const [i, p] of photos.entries()) {
    const b = boxes[i];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 28);
    ctx.clip();
    ctx.fillStyle = EMPTY;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    try {
      const img = await loadImage(p.url);
      const s = Math.max(b.w / img.naturalWidth, b.h / img.naturalHeight);
      const sw = b.w / s;
      const sh = b.h / s;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, b.x, b.y, b.w, b.h);
    } catch {
      // fotoğraf açılamazsa zemin rengi ve isim kalır
    }
    const shade = ctx.createLinearGradient(0, b.y + b.h - 190, 0, b.y + b.h);
    shade.addColorStop(0, 'rgba(38,48,74,0)');
    shade.addColorStop(1, 'rgba(38,48,74,.8)');
    ctx.fillStyle = shade;
    ctx.fillRect(b.x, b.y + b.h - 190, b.w, 190);
    ctx.fillStyle = '#FFFFFF';
    fitText(ctx, p.name, (px) => `700 ${px}px ${SERIF}`, 56, b.w - 64);
    ctx.fillText(p.name, b.x + 32, b.y + b.h - 36);
    ctx.restore();
  }

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `600 36px ${SANS}`;
  const fw = ctx.measureText(d.footer).width;
  ctx.fillText(d.footer, W / 2 + 34, 1790);
  await drawLogo(ctx, W / 2 + 34 - fw / 2 - 74, 1748, 58);
  return canvasToBlob(c, 'image/png');
}
