// Paylaşılabilir özet kartı: 1080×1920 (hikâye biçimi), açık İstanbul teması.
import { canvasToBlob, drawLogo, loadImage } from './image';

const BG = '#F7F3EA';
const TEXT = '#2B2622';
const MUTED = '#7A7068';
const PRIMARY = '#39405E'; // İznik turkuazı
const PRIMARY_DARK = '#2D334C';
const COBALT = '#7A2E3A'; // İznik kobaltı
const LINE = '#E7DFD0';
const MIST = '#EDECE0';
const SANS = "'DM Sans Variable', 'DM Sans', system-ui, sans-serif";
const SERIF = "'DM Serif Display', Georgia, serif";

export type WrappedCardData = {
  kicker: string; // "Keddy özeti"
  period: string; // "Kasım 2026"
  persona: string; // "Boğaz Akşamcısı"
  personaLine: string;
  stats: { value: number; label: string }[]; // 4 adet
  topLabel: string;
  topCat: { name: string; line: string; photoUrl: string } | null;
  footer: string;
};

/** İznik çinisinden sekiz köşeli yıldız. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, s * 0.16, 0, Math.PI * 2);
  ctx.stroke();
}

/** Alt kenarda ince çizgiyle yamaç evleri ve Galata silüeti. */
function skyline(ctx: CanvasRenderingContext2D, y: number, w: number) {
  ctx.save();
  ctx.strokeStyle = PRIMARY_DARK;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, y);
  // Kırma çatılı evler ve Galata Kulesi (cami yok)
  const house = (x: number, wd: number, h: number) => {
    ctx.lineTo(x, y);
    ctx.lineTo(x, y - h);
    ctx.lineTo(x + wd / 2, y - h - wd * 0.35);
    ctx.lineTo(x + wd, y - h);
    ctx.lineTo(x + wd, y);
  };
  house(60, 70, 50);
  house(150, 90, 80);
  house(260, 60, 40);
  house(340, 100, 70);
  house(470, 70, 55);
  house(560, 90, 90);
  house(680, 80, 45);
  ctx.lineTo(860, y);
  ctx.lineTo(860, y - 95);
  ctx.lineTo(880, y - 125);
  ctx.lineTo(900, y - 95);
  ctx.lineTo(900, y);
  house(940, 80, 60);
  ctx.lineTo(w, y);
  ctx.stroke();
  ctx.restore();
}

function fit(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, max: number) {
  let px = start;
  ctx.font = font(px);
  while (ctx.measureText(text).width > max && px > 24) {
    px -= 4;
    ctx.font = font(px);
  }
}

export async function renderWrappedCard(d: WrappedCardData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`600 64px 'DM Sans Variable'`), document.fonts.load(`400 64px 'DM Serif Display'`)]);
  } catch {
    // Yazı tipleri yüklenemezse sistem yazı tipiyle devam edilir.
  }
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // Üstte soluk çini deseni
  ctx.save();
  ctx.strokeStyle = PRIMARY_DARK;
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    ctx.globalAlpha = 0.13 - row * 0.03;
    for (let col = 0; col < 9; col++) star(ctx, 60 + col * 120 + (row % 2) * 60, 60 + row * 110, 52);
  }
  ctx.restore();

  const X = 90;
  ctx.textAlign = 'left';
  ctx.fillStyle = PRIMARY_DARK;
  ctx.font = `600 34px ${SANS}`;
  ctx.fillText(d.kicker.toLocaleUpperCase(), X, 470);
  ctx.fillStyle = TEXT;
  fit(ctx, d.period, (px) => `400 ${px}px ${SERIF}`, 150, W - 2 * X);
  ctx.fillText(d.period, X, 610);

  // Kişilik
  ctx.fillStyle = MIST;
  ctx.beginPath();
  ctx.roundRect(X, 670, W - 2 * X, 190, 32);
  ctx.fill();
  ctx.fillStyle = COBALT;
  ctx.beginPath();
  ctx.arc(X + 70, 765, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEXT;
  fit(ctx, d.persona, (px) => `600 ${px}px ${SANS}`, 60, W - 2 * X - 160);
  ctx.fillText(d.persona, X + 130, 760);
  ctx.fillStyle = MUTED;
  fit(ctx, d.personaLine, (px) => `400 ${px}px ${SANS}`, 32, W - 2 * X - 160);
  ctx.fillText(d.personaLine, X + 130, 815);

  // Sayılar (2×2)
  const gw = (W - 2 * X - 30) / 2;
  d.stats.slice(0, 4).forEach((s, i) => {
    const x = X + (i % 2) * (gw + 30);
    const y = 910 + Math.floor(i / 2) * 230;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, gw, 200, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = i === 0 ? PRIMARY : TEXT;
    ctx.font = `600 104px ${SANS}`;
    ctx.fillText(String(s.value), x + 36, y + 118);
    ctx.fillStyle = MUTED;
    ctx.font = `500 34px ${SANS}`;
    ctx.fillText(s.label, x + 38, y + 170);
  });

  // Dönemin kedisi
  if (d.topCat) {
    const cy = 1490;
    const r = 120;
    const cx = X + r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = MIST;
    ctx.fill();
    ctx.clip();
    try {
      if (!d.topCat.photoUrl) throw new Error('no photo');
      const img = await loadImage(d.topCat.photoUrl);
      const s = Math.max((2 * r) / img.naturalWidth, (2 * r) / img.naturalHeight);
      const sw = (2 * r) / s;
      const sh = (2 * r) / s;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, cx - r, cy - r, 2 * r, 2 * r);
    } catch {
      ctx.fillStyle = PRIMARY;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(cx, cy + 20, 60, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    const tx = cx + r + 44;
    ctx.fillStyle = PRIMARY_DARK;
    ctx.font = `600 30px ${SANS}`;
    ctx.fillText(d.topLabel.toLocaleUpperCase(), tx, cy - 50);
    ctx.fillStyle = TEXT;
    fit(ctx, d.topCat.name, (px) => `400 ${px}px ${SERIF}`, 96, W - tx - X);
    ctx.fillText(d.topCat.name, tx, cy + 30);
    ctx.fillStyle = MUTED;
    fit(ctx, d.topCat.line, (px) => `400 ${px}px ${SANS}`, 30, W - tx - X);
    ctx.fillText(d.topCat.line, tx, cy + 82);
  }

  skyline(ctx, 1806, W);
  ctx.fillStyle = TEXT;
  ctx.textAlign = 'center';
  ctx.font = `400 40px ${SERIF}`;
  const fw = ctx.measureText(d.footer).width;
  ctx.fillText(d.footer, W / 2 + 30, 1866);
  await drawLogo(ctx, W / 2 + 30 - fw / 2 - 66, 1818, 56);
  return canvasToBlob(c, 'image/png');
}
