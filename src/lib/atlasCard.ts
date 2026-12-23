// Kedi Atlası paylaşım kartı (1080×1920): dolu boşluklarda kendi fotoğrafların, diğerlerinde siluet.
import { canvasToBlob, drawLogo, loadImage } from './image';
import { svgDataUrl } from './accessories';
import { CAT_VIEWBOX, catShape } from './logo';

const PAPER = '#FAF7F2';
const INK = '#26304A';
const INK_2 = '#545D74';
const EMPTY = '#F3EDE3';
const SHADE = '#DDD4C7';
const SERIF = "'Playfair Display', Georgia, serif";
const SANS = "'DM Sans Variable', 'DM Sans', system-ui, sans-serif";

export type AtlasCardData = { title: string; line: string; footer: string; slots: { name: string; found: boolean; photoUrl: string | null }[] };

export async function renderAtlasCard(d: AtlasCardData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`700 64px 'Playfair Display'`), document.fonts.load(`600 40px 'DM Sans Variable'`)]);
  } catch {
    // yazı tipi yüklenemezse sistem yazı tipiyle devam edilir
  }
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = INK;
  ctx.font = `700 92px ${SERIF}`;
  ctx.fillText(d.title, 90, 270);
  ctx.fillStyle = INK_2;
  ctx.font = `500 42px ${SANS}`;
  ctx.fillText(d.line, 90, 350);

  const [vx, vy, vw, vh] = CAT_VIEWBOX.split(/\s+/).map(Number);
  const cat = await loadImage(
    svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${vw * 4}" height="${vh * 4}" viewBox="${vx} ${vy} ${vw} ${vh}">${catShape(SHADE, EMPTY)}</svg>`),
  );
  const W = 284;
  const H = 330;
  for (const [i, s] of d.slots.entries()) {
    const x = 90 + (i % 3) * (W + 24);
    const y = 450 + Math.floor(i / 3) * (H + 84);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, W, H, 26);
    ctx.clip();
    ctx.fillStyle = EMPTY;
    ctx.fillRect(x, y, W, H);
    const img = s.photoUrl ? await loadImage(s.photoUrl).catch(() => null) : null;
    if (img) {
      const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - W / k) / 2, (img.naturalHeight - H / k) / 2, W / k, H / k, x, y, W, H);
    } else {
      const h = 210;
      const w = (h * vw) / vh;
      ctx.drawImage(cat, x + (W - w) / 2, y + (H - h) / 2, w, h);
    }
    ctx.restore();
    ctx.fillStyle = s.found ? INK : INK_2;
    ctx.font = `${s.found ? 700 : 500} 32px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.name, x + W / 2, y + H + 46);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `600 36px ${SANS}`;
  const fw = ctx.measureText(d.footer).width;
  ctx.fillText(d.footer, 540 + 34, 1800);
  await drawLogo(ctx, 540 + 34 - fw / 2 - 74, 1758, 58);
  return canvasToBlob(c, 'image/png');
}
