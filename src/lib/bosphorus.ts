// Keddy'nin İstanbul manzara katmanı: gün batımı göğü, gerçekçi oranlı tek renk (duoton) silüet
// (Galata Kulesi ve yamaç evleri, Kız Kulesi, Boğaz'da vapur; camiler yalnızca uzakta soluk), ince
// çizgi martılar ve dalgalar. Karakter ya da çizgi film çizimi yok: önüne gerçek kedi fotoğrafı konur
// (components/Bosphorus.tsx). Gerçek İstanbul fotoğrafı eklenirse (src/data/heroPhotos.ts) gök onun yerine geçer.
//
// Tek kaynak: React (components/Bosphorus.tsx) ve açılış ekranı (vite.config.ts index.html'e basar).
// Hareketler yalnızca transform/opacity ile; "hareketi azalt" tercihinde ve .paused sınıfında durur.

import { dome, G, galata, hagiaSophia, blueMosque, houses, minaret, rect } from './skyline';

const STYLE = `
.bz{display:block;width:100%;height:100%}
.bz-gull,.bz-wing,.bz-wave,.bz-sun{transform-box:fill-box}
.bz-ferry{animation:bz-sail 60s linear -20s infinite}
@keyframes bz-sail{from{transform:translateX(-140px)}to{transform:translateX(900px)}}
.bz-gull{animation:bz-glide 16s ease-in-out infinite alternate}
.bz-wing{animation:bz-flap 1.1s ease-in-out infinite alternate;transform-origin:50% 100%}
.bz-wave{animation:bz-wave 9s ease-in-out infinite alternate}
.bz-sun{animation:bz-sun 8s ease-in-out infinite alternate;transform-origin:50% 50%}
@keyframes bz-glide{0%{transform:translate(0,0)}50%{transform:translate(36px,-10px)}100%{transform:translate(80px,4px)}}
@keyframes bz-flap{from{transform:scaleY(1)}to{transform:scaleY(.45)}}
@keyframes bz-wave{from{transform:translateX(-18px)}to{transform:translateX(18px)}}
@keyframes bz-sun{from{opacity:.75;transform:scale(1)}to{opacity:1;transform:scale(1.06)}}
.bz.paused *,.bz-paused .bz *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.bz *{animation:none!important}}
`;

/** Gün batımı + Boğaz renkleri (fotoğrafsız göğün ve renk örtüsünün tonları). */
export const SKY = {
  top: '#3E5A8C',
  mid: '#C98A8E',
  low: '#F4B183',
  sea: ['#2D8A9A', '#173F66'],
  sun: '#FFE4B0',
  ink: '#24304F', // yakın silüet (lacivert-mürdüm)
  far: '#6E6A99', // uzak, soluk silüet
} as const;

// Silüet parçaları skyline.ts ölçeğinde (taban y = G) çizilir, sonra 800'lük sahneye yerleştirilir.
// Dar ekranlarda sahne ortadan kırpıldığı için Galata ve Kız Kulesi ortaya yakın durur.
const NEAR = [houses(0, 58, 3), galata(72), houses(86, 150, 11)].join('');
const NEAR_NO_TOWER = [houses(0, 150, 13)].join('');
const SHORE = [houses(0, 120, 17)].join('');
const FAR = [hagiaSophia(60), blueMosque(200)].join('');
const MAIDEN = [dome(10, 127, 16, 4), rect(3, 104, 17, 127), rect(0, 100, 20, 104), dome(10, 100, 6.5, 6), rect(20, 108, 26, 127), minaret(23, 92, 108, 2.4)].join('');
const FERRY = ['M0 16H52L46 23H6Z', rect(8, 10, 44, 16), rect(13, 6, 39, 10), rect(24, 0, 29, 6)].join('');

/**
 * id: aynı sayfada birden fazla katman olursa gradyanlar çakışmasın.
 * sky: gökyüzü ve denizi de çiz (arkada gerçek fotoğraf yoksa). skyline: silüeti çiz (varsayılan açık).
 * slice: kutuyu doldur. tint: göğün üst tonu (semt kartları). tower: Galata Kulesi (varsayılan açık;
 * kulenin görünmediği semtlerin kartlarında kapalı).
 */
export function bosphorusSvg(
  opts: { id?: string; attrs?: string; sky?: boolean; skyline?: boolean; slice?: boolean; tint?: string; tower?: boolean } = {},
): string {
  const id = opts.id ?? 'bz';
  const W = 800;
  const H = 400;
  const SEA = 300;
  const gull = (x: number, y: number, s: number, d: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="bz-gull" style="animation-duration:${d}s;animation-delay:-${Math.round(d / 3)}s">` +
    `<path class="bz-wing" d="M-14 0q7-9 14 0q7-9 14 0" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  const waves = [0, 1, 2, 3]
    .map((i) => {
      const y = SEA + 22 + i * 18;
      const x = -40 + (i % 2) * 30;
      let d = `M${x} ${y}`;
      for (let k = 0; k < 14; k++) d += 'q16 -4 32 0t32 0';
      return `<path class="bz-wave" style="animation-delay:-${i * 2}s" d="${d}" opacity="${0.32 - i * 0.06}"/>`;
    })
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="bz" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax ${opts.slice ? 'slice' : 'meet'}" ${opts.attrs ?? ''}>` +
    `<style>${STYLE}</style>` +
    (opts.sky
      ? `<defs><linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${opts.tint ?? SKY.top}"/><stop offset=".55" stop-color="${SKY.mid}"/><stop offset="1" stop-color="${SKY.low}"/></linearGradient>` +
        `<linearGradient id="${id}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY.sea[0]}"/><stop offset="1" stop-color="${SKY.sea[1]}"/></linearGradient>` +
        `<radialGradient id="${id}-glow" cx="560" cy="${SEA}" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${SKY.sun}" stop-opacity=".9"/><stop offset=".4" stop-color="${SKY.sun}" stop-opacity=".25"/><stop offset="1" stop-color="${SKY.sun}" stop-opacity="0"/></radialGradient></defs>` +
        `<rect width="${W}" height="${SEA}" fill="url(#${id}-sky)"/><rect width="${W}" height="${SEA}" fill="url(#${id}-glow)"/>` +
        `<circle class="bz-sun" cx="560" cy="${SEA - 6}" r="30" fill="${SKY.sun}"/>` +
        `<rect y="${SEA}" width="${W}" height="${H - SEA}" fill="url(#${id}-sea)"/>` +
        `<path d="M0 ${SEA}H${W}" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="1"/>`
      : '') +
    (opts.skyline === false
      ? ''
      : // uzakta tarihî yarımada (soluk, küçük), yakında Galata yamacı, suda Kız Kulesi
        `<g transform="translate(530 ${SEA - G * 0.5}) scale(.5)" fill="${SKY.far}" opacity=".3"><path d="${FAR}"/></g>` +
        `<g transform="translate(0 ${SEA - G * 0.9}) scale(.9)" fill="${SKY.ink}" opacity=".75"><path d="${SHORE}"/></g>` +
        `<path d="M96 ${SEA}C150 ${SEA - 30} 180 ${SEA - 43} 206 ${SEA - 43}H372C398 ${SEA - 43} 430 ${SEA - 30} 480 ${SEA}Z" fill="${SKY.ink}"/>` +
        `<g transform="translate(150 ${SEA - 22 - G * 0.9}) scale(.9)" fill="${SKY.ink}"><path d="${houses(0, 60, 31)}"/></g>` +
        `<g transform="translate(372 ${SEA - 22 - G * 0.9}) scale(.9)" fill="${SKY.ink}"><path d="${houses(0, 60, 37)}"/></g>` +
        `<g transform="translate(200 ${SEA - 42 - G * 1.15}) scale(1.15)" fill="${SKY.ink}"><path d="${opts.tower === false ? NEAR_NO_TOWER : NEAR}"/></g>` +
        `<g transform="translate(130 ${SEA - G * 0.95}) scale(.95)" fill="${SKY.ink}"><path d="${houses(0, 70, 23)}"/></g>` +
        `<g transform="translate(360 ${SEA - G * 0.95}) scale(.95)" fill="${SKY.ink}"><path d="${houses(0, 70, 29)}"/></g>` +
        `<g transform="translate(522 ${SEA - 127 * 1.2 + 4}) scale(1.2)" fill="${SKY.ink}"><path d="${MAIDEN}"/></g>` +
        `<g transform="translate(660 ${SEA - G * 0.9}) scale(.9)" fill="${SKY.ink}" opacity=".75"><path d="${SHORE}"/></g>` +
        `<g class="bz-ferry"><g transform="translate(0 ${SEA - 22}) scale(1.1)" fill="${SKY.ink}"><path d="${FERRY}"/></g></g>`) +
    `<g fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round">${waves}</g>` +
    gull(250, 110, 1.2, 17) +
    gull(360, 70, 0.9, 22) +
    gull(600, 150, 1, 14) +
    gull(160, 170, 0.7, 26) +
    `</svg>`
  );
}
