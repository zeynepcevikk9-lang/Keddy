// Keddy logosu: kendi çizdiğimiz damga (lisans sorunu yok).
// Çift halkalı yuvarlak bir mühür; içinde rıhtımda oturan gerçekçi bir sokak kedisi silüeti,
// arkasında ince İstanbul silueti, altında Boğaz'ın gravür çizgileri. Tek renk (derin zeytin).
// Tek kaynak: React bileşenleri (components/Logo.tsx, Art.tsx), açılış animasyonu (vite.config.ts
// index.html'e basar), tuval çizimleri (image.ts) ve public/ altındaki ikonlar (scripts/icons.mjs).
import { SKYLINE_LAND, SKYLINE_W } from './skyline';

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

/** Damga logosunun SVG içeriği (dış <svg> etiketi olmadan), 0 0 512 512. */
export function logoMark(color: string = BRAND.olive, bg: string = BRAND.bone): string {
  const ground = 360;
  const s = 0.72; // kedi ölçeği
  const tx = 256 - 236 * s; // kedi ortanın biraz solunda
  const ty = ground - 420 * s;
  const sk = 440 / SKYLINE_W; // siluet genişliği 440
  const water = [384, 404, 422, 438]
    .map((y, i) => {
      const half = Math.round(Math.sqrt(212 * 212 - (y - 256) ** 2) - 26 - i * 6);
      const gap = i % 2 ? 0 : 40;
      return gap
        ? `<path d="M${256 - half} ${y}H${256 - gap}M${256 + gap} ${y}H${256 + half}"/>`
        : `<path d="M${256 - half} ${y}H${256 + half}"/>`;
    })
    .join('');
  return (
    `<defs><clipPath id="keddy-seal"><circle cx="256" cy="256" r="214"/></clipPath></defs>` +
    `<circle class="seal-ring" pathLength="100" cx="256" cy="256" r="236" fill="none" stroke="${color}" stroke-width="10"/>` +
    `<circle class="seal-ring" pathLength="100" cx="256" cy="256" r="218" fill="none" stroke="${color}" stroke-width="2.5"/>` +
    `<g class="seal-scene" clip-path="url(#keddy-seal)">` +
    `<g transform="translate(${256 - 220} ${ground - 118 * sk}) scale(${sk})" fill="${color}" opacity=".3"><path d="${SKYLINE_LAND}"/></g>` +
    `<path d="M40 ${ground}H472" stroke="${color}" stroke-width="3"/>` +
    `<g stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity=".55">${water}</g>` +
    `<g transform="translate(${tx} ${ty}) scale(${s})">${catShape(color, bg)}</g>` +
    `</g>`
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
    // favicon: halkasız, yalnızca kedi (16-32 px'te okunur kalsın)
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CAT_VIEWBOX}">` +
      `<rect x="96" y="60" width="312" height="376" rx="60" fill="${BRAND.bone}"/>` +
      `<g transform="translate(26 22) scale(.9)">${catShape(BRAND.olive, BRAND.bone)}</g></svg>`
    );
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
