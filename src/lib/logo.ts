// Keddy logosu: kendi çizimimiz (lisans sorunu yok).
// Yuvarlak pencerede gün batımı ve Boğaz; ortada denizden başını uzatan yuvarlak, tatlı sarman kedi
// (yüz çizimi catFace.ts, kapak sahnesiyle aynı). Harita işaretleri için yandan kedi silüeti de burada.
// Tek kaynak: React bileşenleri (components/Logo.tsx, Art.tsx), açılış animasyonu (vite.config.ts
// index.html'e basar), tuval çizimleri (image.ts) ve public/ altındaki ikonlar (scripts/icons.mjs).
import { catFace } from './catFace';

/** Uygulama paletiyle aynı renkler (src/styles.css :root). */
export const BRAND = {
  olive: '#4F5D3A', // derin zeytin: ana renk
  oliveDeep: '#3F4B2E',
  bone: '#F7F3EA', // kemik beyazı zemin
  stone: '#EDECE0',
  ink: '#2B2622', // sıcak antrasit metin
  wine: '#7A2E3A', // şarap: ikincil vurgu
  gold: '#B0823A', // simit altını: ödüller
  sea: '#6C7F8E', // Boğaz mavisi: yalnızca küçük işaretler
} as const;

// ---- Oturan kedi (yandan, sağa bakıyor). Görünüm kutusu 0 0 512 512, taban y = 420. ----
/** Gövde ve baş: tek parça silüet. */
export const CAT_BODY =
  'M172 420C120 420 100 370 112 326C122 288 150 262 178 240C202 221 219 199 226 176' +
  'C228 152 234 134 246 122L252 78L282 102C292 97 302 97 310 100L330 74L334 115' +
  'C342 122 348 128 352 135C355 140 354 145 350 148C346 152 341 154 336 156C332 161 327 164 321 167' +
  'C318 172 318 176 320 180C334 198 343 220 341 246C339 268 333 286 331 302L332 400' +
  'C334 408 346 410 350 416L350 420Z';
/** Kuyruk: ön ayakların önüne dolanır (kalın çizgi). */
export const CAT_TAIL = 'M176 417C232 433 320 432 372 420C394 414 398 398 388 392';
/** Arka bacağı belirten ince boşluk çizgisi (zemin renginde). */
export const CAT_THIGH = 'M272 418C240 402 228 356 258 322';
/** Kediyi kırpan görünüm kutusu. */
export const CAT_VIEWBOX = '96 60 312 376';

/** Kedi silüeti SVG parçası. bg: arka bacak çizgisinin rengi (zemin). */
export function catShape(color: string, bg: string): string {
  return (
    `<path d="${CAT_BODY}" fill="${color}"/>` +
    `<path d="${CAT_TAIL}" fill="none" stroke="${color}" stroke-width="15" stroke-linecap="round"/>` +
    `<path d="${CAT_THIGH}" fill="none" stroke="${bg}" stroke-width="5" stroke-linecap="round"/>`
  );
}

/** Logonun renkleri: gün batımı gökyüzü ve turkuaz-lacivert deniz. */
export const LOGO_COLORS = {
  sky: ['#7C8FD0', '#E99AAE', '#FFC98A'],
  sea: ['#2FA7B4', '#1B4F80'],
} as const;

/**
 * Logo: yuvarlak bir pencerede gün batımı, altta Boğaz, ortada denizden başını uzatan
 * yuvarlak, tatlı sarman kedi. Dış <svg> etiketi olmadan, 0 0 512 512.
 * color/bg eski imzayla uyum için durur; logo artık çok renkli.
 */
export function logoMark(_color?: string, _bg?: string, opts: { ring?: boolean } = {}): string {
  const id = 'keddy-logo';
  const sea = 372;
  const waves = [sea + 24, sea + 52, sea + 80]
    .map((y, i) => `<path d="M${120 + i * 20} ${y}q16 -8 32 0t32 0M${300 - i * 10} ${y + 10}q16 -8 32 0t32 0"/>`)
    .join('');
  return (
    `<defs><clipPath id="${id}-clip"><circle cx="256" cy="256" r="236"/></clipPath>` +
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">${LOGO_COLORS.sky.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient>` +
    `<linearGradient id="${id}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LOGO_COLORS.sea[0]}"/><stop offset="1" stop-color="${LOGO_COLORS.sea[1]}"/></linearGradient></defs>` +
    `<g clip-path="url(#${id}-clip)">` +
    `<rect width="512" height="512" fill="url(#${id}-sky)"/>` +
    `<circle cx="256" cy="${sea}" r="150" fill="#FFE7A8" opacity=".55"/>` +
    `<rect y="${sea}" width="512" height="${512 - sea}" fill="url(#${id}-sea)"/>` +
    `<g transform="translate(256 300) scale(2.25)">${catFace()}</g>` +
    `<g fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity=".6">${waves}</g>` +
    `</g>` +
    (opts.ring === false ? '' : `<circle class="seal-ring" cx="256" cy="256" r="236" fill="none" stroke="#FFF8EE" stroke-width="10"/>`)
  );
}

/** Bağımsız logo SVG'si (şeffaf zemin). */
export function logoSvg(attrs = '', color?: string, bg?: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${attrs}>${logoMark(color, bg)}</svg>`;
}

/**
 * Uygulama ikonu: kemik beyazı zemin, ortada zeytin yeşili damga.
 * maskable: zemin kenara kadar taşar (köşe yuvarlatmayı işletim sistemi yapar), damga güvenli dairede.
 */
export function iconSvg(opts: { maskable?: boolean; small?: boolean } = {}): string {
  const rx = opts.maskable ? 0 : 116;
  if (opts.small) {
    // favicon: halkasız, yalnızca yuvarlak pencere (16-32 px'te okunur kalsın)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 472 472">${logoMark(undefined, undefined, { ring: false })}</svg>`;
  }
  const scale = opts.maskable ? 0.78 : 0.86;
  const off = 256 * (1 - scale);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
    `<rect width="512" height="512" rx="${rx}" fill="${BRAND.bone}"/>` +
    `<g transform="translate(${off} ${off}) scale(${scale})">${logoMark()}</g>` +
    `</svg>`
  );
}
