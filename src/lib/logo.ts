// Keddy logosu: kendi çizdiğimiz kedi başı (lisans sorunu yok).
// Alnında İznik yıldızı (iç içe iki kare), mutlu kapalı gözler, simit sarısı burun.
// Tek kaynak: React bileşeni (components/Logo.tsx), açılış animasyonu (vite.config.ts
// index.html'e basar) ve public/ altındaki uygulama ikonları (scripts/icons.mjs) buradan üretilir.
//
// Görünüm kutusu 0 0 512 512, baş yaklaşık (256, 258) merkezli; kulak uçları merkeze
// ~190 birim uzaklıkta, yani maskable ikonun güvenli dairesine (r = 205) sığar.

export type LogoTone = 'blue' | 'cream';

const PALETTE: Record<LogoTone, { head: string; ear: string; star: string; dot: string; face: string; nose: string }> = {
  // açık zemin üzerinde: Boğaz mavisi baş
  blue: { head: '#3D73B5', ear: '#8FB3DB', star: '#FBFAF7', dot: '#2E8C88', face: '#FBFAF7', nose: '#E2B866' },
  // mavi zemin üzerinde (uygulama ikonu): krem baş
  cream: { head: '#FBFAF7', ear: '#BFE0DC', star: '#2E8C88', dot: '#FBFAF7', face: '#2B3A4E', nose: '#B0823A' },
};

/** Kedi başı işaretinin SVG içeriği (dış <svg> etiketi olmadan). */
export function logoMark(tone: LogoTone = 'blue'): string {
  const p = PALETTE[tone];
  const ears =
    `<polygon points="122,250 144,102 236,176" fill="${p.head}" stroke="${p.head}" stroke-width="28" stroke-linejoin="round"/>` +
    `<polygon points="390,250 368,102 276,176" fill="${p.head}" stroke="${p.head}" stroke-width="28" stroke-linejoin="round"/>` +
    `<polygon points="156,196 162,140 208,178" fill="${p.ear}" stroke="${p.ear}" stroke-width="14" stroke-linejoin="round"/>` +
    `<polygon points="356,196 350,140 304,178" fill="${p.ear}" stroke="${p.ear}" stroke-width="14" stroke-linejoin="round"/>`;
  const head = `<ellipse cx="256" cy="296" rx="152" ry="128" fill="${p.head}"/>`;
  const star =
    `<g transform="translate(256 232)">` +
    `<rect x="-21" y="-21" width="42" height="42" rx="2" fill="${p.star}"/>` +
    `<rect x="-21" y="-21" width="42" height="42" rx="2" fill="${p.star}" transform="rotate(45)"/>` +
    `<circle r="8" fill="${p.dot}"/></g>`;
  const eyes =
    `<g fill="none" stroke="${p.face}" stroke-width="13" stroke-linecap="round">` +
    `<path class="logo-eye" d="M178 306 Q201 284 224 306"/>` +
    `<path class="logo-eye" d="M288 306 Q311 284 334 306"/>` +
    `<path d="M232 356 Q244 370 256 356 Q268 370 280 356" stroke-width="9"/></g>`;
  const nose = `<path d="M242 330 H270 Q274 330 271 334 L259 346 Q256 349 253 346 L241 334 Q238 330 242 330Z" fill="${p.nose}"/>`;
  const whiskers =
    `<g stroke="${p.face}" stroke-width="6" stroke-linecap="round" opacity=".35">` +
    `<path d="M150 334 L112 328"/><path d="M152 352 L116 360"/>` +
    `<path d="M362 334 L400 328"/><path d="M360 352 L396 360"/></g>`;
  return ears + head + star + eyes + nose + whiskers;
}

/** Bağımsız logo SVG'si (şeffaf zemin). */
export function logoSvg(attrs = '', tone: LogoTone = 'blue'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${attrs}>${logoMark(tone)}</svg>`;
}

/**
 * Uygulama ikonu: Boğaz mavisi zemin, krem kedi başı.
 * maskable: zemin kenara kadar taşar (köşe yuvarlatmayı işletim sistemi yapar);
 * normal: yuvarlak köşeli kare, baş biraz küçültülür.
 */
export function iconSvg(opts: { maskable?: boolean } = {}): string {
  const bg = opts.maskable
    ? `<rect width="512" height="512" fill="url(#kb)"/>`
    : `<rect width="512" height="512" rx="116" fill="url(#kb)"/>`;
  const scale = opts.maskable ? 0.82 : 0.9;
  const off = 256 * (1 - scale);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
    `<defs><linearGradient id="kb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A82C2"/><stop offset="1" stop-color="#2F5D9E"/></linearGradient>` +
    `<clipPath id="kc"><rect width="512" height="512" rx="${opts.maskable ? 0 : 116}"/></clipPath></defs>` +
    `<g clip-path="url(#kc)">` +
    bg +
    // Boğaz dalgası
    `<path d="M0 452 Q64 430 128 452 T256 452 T384 452 T512 452" fill="none" stroke="#FBFAF7" stroke-opacity=".16" stroke-width="10"/>` +
    `<g transform="translate(${off} ${off - 8}) scale(${scale})">${logoMark('cream')}</g>` +
    `</g></svg>`
  );
}
