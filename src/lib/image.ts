import { accessoryById, svgDataUrl, type Worn } from './accessories';
import { logoSvg } from './logo';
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

/** Vizördeki kare, tek seferde kayıt boyutunda (önce büyük JPEG yapıp yeniden açıp küçültmek beklettiriyordu). */
export function framePhoto(video: HTMLVideoElement): Promise<Blob> {
  return shrink(video, video.videoWidth, video.videoHeight);
}

function shrink(img: CanvasImageSource, fullW: number, fullH: number): Promise<Blob> {
  const scale = Math.min(1, PHOTO_SIDE / Math.max(fullW, fullH));
  const w = Math.round(fullW * scale);
  const h = Math.round(fullH * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return canvasToBlob(canvas, 'image/jpeg', PHOTO_QUALITY);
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
const COBALT = '#7A3A2A'; // koyu kiremit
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

/**
 * Çıkartma: 512×512 WebP, şeffaf arka plan, beyaz kenarlıklı yuvarlak kesilmiş kedi,
 * replik balonu ve küçük Keddy işareti.
 * Not: WhatsApp çıkartma kuralları (boyut, dosya sınırı, paket) yayından önce güncel belgeden doğrulanmalı.
 */
export async function renderSticker(photoUrl: string, quote: string): Promise<Blob> {
  const img = await loadImage(photoUrl);
  await ensureFonts();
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
  ctx.font = `500 22px ${SANS}`;
  const lines = wrapLines(ctx, quote, 380).slice(0, 3);
  const bh = 24 + lines.length * 28;
  const bx = 40, by = 12, bw = 432;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = PRIMARY;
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
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, 256, by + 38 + i * 28));

  // küçük işaret
  ctx.font = `400 22px ${SERIF}`;
  const tag = 'Keddy';
  const tw = ctx.measureText(tag).width + 28 + 26;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = PRIMARY;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(S - tw - 16, S - 44, tw, 32, 16);
  ctx.fill();
  ctx.stroke();
  await drawLogo(ctx, S - tw - 6, S - 42, 26);
  ctx.fillStyle = PRIMARY;
  ctx.fillText(tag, S - 16 - (tw - 26) / 2, S - 21);

  // WhatsApp için küçük dosya: kaliteyi düşürerek ~100 KB altına in
  let q = 0.9;
  let blob = await canvasToBlob(c, 'image/webp', q);
  while (blob.size > 100 * 1024 && q > 0.4) {
    q -= 0.1;
    blob = await canvasToBlob(c, 'image/webp', q);
  }
  return blob;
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

/**
 * "İstanbul'dan selamlar" kartpostalı (1600×1040, yatay).
 * Solda kedinin fotoğrafı, sağda selam yazısı, kedinin adı, semt, tarih ve İznik yıldızlı pul.
 * Renkler açık İstanbul temasından: taş zemin, kiremit damga.
 */
export async function renderPostcard(opts: {
  photoUrl: string;
  greeting: string;
  line: string; // ör. "Pamuk ile tanıştım"
  area: string;
  date: string;
  accessories?: Worn[];
}): Promise<Blob> {
  const img = await loadImage(opts.photoUrl);
  const W = 1600, H = 1040;
  const LINE = '#DCCFBD';
  await ensureFonts();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  // ince kiremit çerçeve
  ctx.strokeStyle = PRIMARY;
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  // fotoğraf
  const px = 70, py = 70, ps = H - 140;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, ps, ps, 18);
  ctx.clip();
  drawCover(ctx, img, px, py, ps, ps);
  await drawAccessories(ctx, opts.accessories ?? [], px, py, ps);
  ctx.restore();

  // orta çizgi (kartpostal arkası gibi)
  const rx = px + ps + 60;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rx - 30, 120);
  ctx.lineTo(rx - 30, H - 120);
  ctx.stroke();

  // pul: tırtıklı kenar + İznik yıldızı
  const sw = 150, sh = 180, sx = W - 70 - sw - 10, sy = 80;
  ctx.fillStyle = '#EBE3D6';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.fillStyle = PAPER;
  for (let x = sx; x <= sx + sw; x += 15) {
    for (const y of [sy, sy + sh]) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = sy; y <= sy + sh; y += 15) {
    for (const x of [sx, sx + sw]) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = PRIMARY;
  ctx.lineWidth = 3;
  const cx = sx + sw / 2, cy = sy + 74, r = 30;
  ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PRIMARY;
  ctx.textAlign = 'center';
  ctx.font = '600 22px "DM Sans Variable", "DM Sans", system-ui, sans-serif';
  ctx.fillText(opts.area || 'İstanbul', cx, sy + sh - 30, sw - 24);

  // damga: pulun üstüne binen turkuaz yuvarlak
  ctx.save();
  ctx.strokeStyle = COBALT;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3;
  const dx = sx - 100, dy = sy + 96;
  ctx.beginPath();
  ctx.arc(dx, dy, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dx, dy, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COBALT;
  ctx.font = '700 18px "DM Sans Variable", "DM Sans", system-ui, sans-serif';
  ctx.fillText('İSTANBUL', dx, dy - 4);
  ctx.font = '500 16px "DM Sans Variable", "DM Sans", system-ui, sans-serif';
  ctx.fillText(opts.date, dx, dy + 20);
  ctx.restore();

  // yazılar
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '400 76px "DM Serif Display", Georgia, serif';
  const gl = wrapLines(ctx, opts.greeting, W - rx - 90);
  gl.slice(0, 2).forEach((l, i) => ctx.fillText(l, rx, 400 + i * 80));
  let y = 400 + Math.min(gl.length, 2) * 80 + 20;
  ctx.fillStyle = PRIMARY;
  ctx.font = '500 40px "DM Sans Variable", "DM Sans", system-ui, sans-serif';
  wrapLines(ctx, opts.line, W - rx - 90)
    .slice(0, 2)
    .forEach((l) => {
      ctx.fillText(l, rx, y);
      y += 52;
    });

  // selamın altında küçük İstanbul silueti
  drawSkyline(ctx, rx - 6, H - 420, W - rx - 84, { land: '#E8D9C4', water: '#E2CFB5', stroke: '#E2CFB5' });

  // adres satırları gibi ince çizgiler
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ly = H - 310 + i * 64;
    ctx.beginPath();
    ctx.moveTo(rx, ly);
    ctx.lineTo(W - 100, ly);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.font = `400 38px ${SERIF}`;
  await drawLogo(ctx, rx - 4, H - 146, 52);
  ctx.fillText('Keddy', rx + 56, H - 104);
  return canvasToBlob(c, 'image/png');
}

/**
 * İlçe kartpostalı (1600×1040, yatay), renderPostcard ile aynı dil: taş zemin, ince çerçeve, tırtıklı pul,
 * üstüne binen damga. Solda ilçenin resmi (postcardArt.ts) ve adı, sağda pul ve kartpostalı açan kedi anları.
 */
export async function renderDistrictPostcard(opts: {
  artSvg: string; // postcardArtSvg(..., { w: 1200, h: 800 })
  name: string;
  kicker: string; // ör. "AVRUPA YAKASI · İSTANBUL"
  line: string; // ilçenin selam satırı
  checklistTitle: string;
  rows: { label: string; cat: string }[];
  stampText: string; // "İSTANBUL"
  date: string;
  footer: string;
  colors: { ink: string; deep: string; accent: string; sun: string; sea: string };
}): Promise<Blob> {
  const art = await loadImage(svgDataUrl(opts.artSvg));
  await ensureFonts();
  const W = 1600, H = 1040;
  const LINE = '#DCCFBD';
  const { ink, deep, accent, sun } = opts.colors;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = deep;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.globalAlpha = 1;

  // resim (3:2)
  const ax = 70, ay = 70, aw = 900, ah = 600;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ax, ay, aw, ah, 18);
  ctx.clip();
  drawCover(ctx, art, ax, ay, aw, ah);
  ctx.restore();

  // resmin altında ad ve selam
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText(opts.kicker.toLocaleUpperCase('tr'), ax + 4, ay + ah + 62);
  ctx.fillStyle = ink;
  ctx.font = `700 104px "Playfair Display", ${SERIF}`;
  ctx.fillText(opts.name, ax, ay + ah + 166, aw);
  ctx.fillStyle = accent;
  ctx.font = `italic 500 38px "Playfair Display", ${SERIF}`;
  wrapLines(ctx, opts.line, aw)
    .slice(0, 2)
    .forEach((l, i) => ctx.fillText(l, ax + 2, ay + ah + 230 + i * 46));

  // kartpostal arkası: orta çizgi
  const rx = 1050;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rx - 30, 110);
  ctx.lineTo(rx - 30, H - 110);
  ctx.stroke();

  // pul: tırtıklı kenar, içinde resmin küçük kesiti
  const sw = 170, sh = 206, sx = W - 70 - sw - 10, sy = 76;
  ctx.fillStyle = sun;
  ctx.fillRect(sx, sy, sw, sh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx + 14, sy + 14, sw - 28, sh - 64);
  ctx.clip();
  drawCover(ctx, art, sx + 14, sy + 14, sw - 28, sh - 64);
  ctx.restore();
  ctx.fillStyle = PAPER;
  for (let x = sx; x <= sx + sw; x += 15) for (const y of [sy, sy + sh]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
  for (let y = sy; y <= sy + sh; y += 15) for (const x of [sx, sx + sw]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = deep;
  ctx.textAlign = 'center';
  ctx.font = `700 26px "Playfair Display", ${SERIF}`;
  ctx.fillText('34', sx + sw / 2, sy + sh - 18);

  // damga: pulun soluna binen çift halka ve dalgalı çizgiler
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 3;
  const dx = sx - 70, dy = sy + 150;
  ctx.beginPath();
  ctx.arc(dx, dy, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dx, dy, 53, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `700 19px ${SANS}`;
  ctx.fillText(opts.stampText, dx, dy - 6);
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText(opts.date, dx, dy + 20);
  for (let i = 0; i < 4; i++) {
    const wy = dy - 36 + i * 22;
    ctx.beginPath();
    ctx.moveTo(dx - 250, wy);
    for (let x = dx - 250; x < dx - 76; x += 24) {
      ctx.quadraticCurveTo(x + 6, wy - 7, x + 12, wy);
      ctx.quadraticCurveTo(x + 18, wy + 7, x + 24, wy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // kedi anları
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = `700 44px "Playfair Display", ${SERIF}`;
  ctx.fillText(opts.checklistTitle, rx, 384);
  let y = 452;
  for (const r of opts.rows.slice(0, 6)) {
    ctx.strokeStyle = deep;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rx + 16, y - 10, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 8, y - 10);
    ctx.lineTo(rx + 14, y - 3);
    ctx.lineTo(rx + 25, y - 18);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = `500 31px ${SANS}`;
    ctx.fillText(r.label, rx + 50, y, W - rx - 130);
    ctx.fillStyle = accent;
    ctx.font = `italic 500 28px "Playfair Display", ${SERIF}`;
    ctx.fillText(r.cat, rx + 50, y + 38, W - rx - 130);
    // adres satırı gibi ince çizgi
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx + 50, y + 58);
    ctx.lineTo(W - 100, y + 58);
    ctx.stroke();
    y += 104;
  }

  // marka
  ctx.fillStyle = ink;
  ctx.font = `400 38px ${SERIF}`;
  await drawLogo(ctx, rx - 4, H - 146, 52);
  ctx.fillText('Keddy', rx + 56, H - 104);
  ctx.fillStyle = MUTED;
  ctx.font = `500 22px ${SANS}`;
  ctx.fillText(opts.footer, rx + 4, H - 70, W - rx - 110);
  return canvasToBlob(c, 'image/png');
}
