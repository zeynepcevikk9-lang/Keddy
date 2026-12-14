// Keddy logosu: kendi çizdiğimiz kedi başı (lisans sorunu yok).
// İznik turkuazı baş, krem ağız, simit altını gözler, alnında lale; burun ve lale
// İznik çinilerindeki koyu lale kırmızısı. Tek kaynak: React bileşeni (components/Logo.tsx),
// açılış animasyonu (vite.config.ts index.html'e basar) ve public/ altındaki uygulama ikonları
// (scripts/icons.mjs) buradan üretilir.
//
// Görünüm kutusu 0 0 512 512, baş (256, 264) civarında; kulak uçları merkeze ~190 birim
// uzaklıkta, yani maskable ikonun güvenli dairesine (r = 205) sığar.

/** Uygulama paletiyle aynı renkler (src/styles.css :root). */
export const BRAND = {
  teal: '#1E7C78', // İznik turkuazı: ana renk
  tealDeep: '#17635F',
  cream: '#FAF7F0',
  mist: '#E6F2EF',
  gold: '#E2B866', // simit altını (açık)
  goldDeep: '#B0823A',
  tulip: '#B23A48', // lale kırmızısı
  ink: '#1A2E33',
  cobalt: '#2F5597',
} as const;

const C = BRAND;

/** Kedi başı işaretinin SVG içeriği (dış <svg> etiketi olmadan). */
export function logoMark(): string {
  const ear = (pts: string, fill: string, w: number) =>
    `<polygon points="${pts}" fill="${fill}" stroke="${fill}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const ears =
    ear('118,252 138,98 236,168', C.teal, 30) +
    ear('394,252 374,98 276,168', C.teal, 30) +
    ear('152,210 158,132 214,174', C.gold, 16) +
    ear('360,210 354,132 298,174', C.gold, 16);
  // yanaklarda hafif tüy çıkıntısı olan baş
  const head =
    `<path d="M256 150C344 150 404 196 412 266C416 296 410 318 398 336L420 352L388 360C364 396 316 420 256 420` +
    `C196 420 148 396 124 360L92 352L114 336C102 318 96 296 100 266C108 196 168 150 256 150Z" fill="${C.teal}"/>`;
  const muzzle =
    `<g fill="${C.cream}"><circle cx="218" cy="356" r="46"/><circle cx="294" cy="356" r="46"/>` +
    `<ellipse cx="256" cy="380" rx="44" ry="34"/></g>`;
  const eye = (x: number, dir: 1 | -1) =>
    `<ellipse cx="${x}" cy="282" rx="31" ry="33" fill="${C.gold}"/>` +
    `<ellipse cx="${x + 3 * dir}" cy="286" rx="19" ry="22" fill="${C.ink}"/>` +
    `<circle cx="${x - 7}" cy="273" r="8" fill="#fff"/><circle cx="${x + 9}" cy="297" r="3.5" fill="#fff"/>`;
  const eyes = `<g class="logo-eyes">${eye(194, 1)}${eye(318, -1)}</g>`;
  // lale: üç uçlu çanak, kısa sap
  const tulip =
    `<path d="M234 190L246 204L256 184L266 204L278 190C282 216 272 232 256 234C240 232 230 216 234 190Z" fill="${C.tulip}"/>` +
    `<path d="M256 234V250" stroke="${C.tulip}" stroke-width="6" stroke-linecap="round"/>`;
  const nose = `<path d="M242 320H270Q276 320 272 326L260 338Q256 342 252 338L240 326Q236 320 242 320Z" fill="${C.tulip}"/>`;
  const mouth =
    `<path d="M256 340V352M256 352Q246 366 234 360M256 352Q266 366 278 360" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`;
  const whiskers =
    `<g stroke="${C.cream}" stroke-width="6" stroke-linecap="round" opacity=".75">` +
    `<path d="M166 344L120 334"/><path d="M168 362L124 370"/><path d="M346 344L392 334"/><path d="M344 362L388 370"/></g>`;
  return ears + head + muzzle + eyes + tulip + nose + mouth + whiskers;
}

/** Bağımsız logo SVG'si (şeffaf zemin). */
export function logoSvg(attrs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${attrs}>${logoMark()}</svg>`;
}

/**
 * Uygulama ikonu: krem zemin, altta Boğaz dalgası, ortada kedi başı.
 * maskable: zemin kenara kadar taşar (köşe yuvarlatmayı işletim sistemi yapar);
 * normal: yuvarlak köşeli kare.
 */
export function iconSvg(opts: { maskable?: boolean } = {}): string {
  const rx = opts.maskable ? 0 : 116;
  const scale = opts.maskable ? 0.8 : 0.9;
  const off = 256 * (1 - scale);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
    `<defs><clipPath id="kc"><rect width="512" height="512" rx="${rx}"/></clipPath></defs>` +
    `<g clip-path="url(#kc)">` +
    `<rect width="512" height="512" fill="${C.cream}"/>` +
    `<path d="M0 448Q64 428 128 448T256 448T384 448T512 448V512H0Z" fill="${C.mist}"/>` +
    `<path d="M0 470Q64 452 128 470T256 470T384 470T512 470" fill="none" stroke="${C.teal}" stroke-opacity=".18" stroke-width="6"/>` +
    `<g transform="translate(${off} ${off - 6}) scale(${scale})">${logoMark()}</g>` +
    `</g></svg>`
  );
}
