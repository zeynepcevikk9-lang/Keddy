// "Boğaz'da gün batımı": kendi çizdiğimiz hareketli İstanbul sahnesi (lisans sorunu yok).
// Sol önde Galata Kulesi'nin yamacı; arkada tarihî yarımada (Sultanahmet Camii, Ayasofya,
// Topkapı Sarayı ve servileri); sağda Kız Kulesi ve Anadolu kıyısı; suda vapur; rıhtımda bir kedi.
//
// Tek kaynak: hem React (components/Bosphorus.tsx) hem açılış ekranı (vite.config.ts index.html'e basar).
// Hareketler yalnızca transform/opacity ile ve SVG'nin kendi <style>'ında; "hareketi azalt" tercihinde
// ve .paused sınıfında (ekran dışı ya da sekme gizli) durur.

import { CAT_BODY, CAT_TAIL, CAT_THIGH } from './logo';
import { blueMosque, dome, G, galata, hagiaSophia, houses, rect, tri } from './skyline';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Servi ağacı (İstanbul mezarlıklarının ve saray bahçelerinin simgesi). */
function cypress(x: number, h: number, base = G) {
  const w = h * 0.16;
  return `M${r1(x)} ${base}C${r1(x - w)} ${r1(base - h * 0.35)} ${r1(x - w * 0.6)} ${r1(base - h * 0.8)} ${r1(x)} ${r1(base - h)}C${r1(x + w * 0.6)} ${r1(base - h * 0.8)} ${r1(x + w)} ${r1(base - h * 0.35)} ${r1(x)} ${base}Z`;
}

/** Topkapı Sarayı: sur, Adalet Kulesi, mutfak bacaları ve küçük kubbeler. */
export function topkapi(x: number) {
  const parts = [
    rect(x - 70, 104, x + 64, G), // sur
    rect(x - 40, 96, x + 30, 104), // köşkler
    // Adalet Kulesi: kare gövde, daha ince üst kat, sivri külah
    rect(x - 7, 62, x + 7, 104),
    rect(x - 8.5, 60, x + 8.5, 62),
    rect(x - 5.5, 46, x + 5.5, 60),
    tri(x - 6.5, 47, 24, x + 6.5),
    rect(x - 0.4, 19, x + 0.4, 24),
    dome(x - 28, 96, 9, 6),
    dome(x + 18, 96, 8, 5.5),
  ];
  // mutfak bacaları: sıra sıra ince bacalar, üstünde minik külahlar
  for (let i = 0; i < 8; i++) {
    const cx = x + 34 + i * 4.2;
    parts.push(rect(cx - 1.1, 90, cx + 1.1, 104), tri(cx - 1.6, 90, 86, cx + 1.6));
  }
  for (const [cx, h] of [[x - 58, 30], [x - 50, 24], [x + 58, 34], [x + 66, 26], [x + 74, 30]] as const) parts.push(cypress(cx, h));
  return parts.join('');
}

/** Tarihî yarımada (skyline.ts koordinatlarında, taban G). Sarayburnu'nda suya iner. */
const PENINSULA = [
  houses(0, 60, 23),
  cypress(66, 22),
  blueMosque(140),
  houses(214, 236, 31),
  hagiaSophia(312),
  houses(388, 400, 41),
  topkapi(480),
  `M556 ${G}L556 110Q575 112 596 ${G}Z`, // Sarayburnu
].join('');

/** Kız Kulesi: kayalık, kule ve kubbesi (skyline koordinatı, su çizgisi G). */
const MAIDEN = [
  `M-22 ${G}Q-14 ${G - 7} 0 ${G - 8}Q14 ${G - 7} 22 ${G}Z`,
  rect(-12, G - 18, 12, G - 7),
  rect(-4.5, G - 44, 4.5, G - 18),
  dome(0, G - 44, 4.5, 6),
  rect(-0.3, G - 54, 0.3, G - 50),
  rect(6, G - 26, 10, G - 18),
  dome(8, G - 26, 2, 2.4),
].join('');

/** Galata yamacı: evler ve büyük Galata Kulesi (skyline koordinatı). */
const GALATA_HOUSES = [houses(0, 40, 7), houses(78, 150, 13), cypress(158, 20), cypress(30, 16)].join('');

const STYLE = `
.bz{display:block;width:100%;height:100%}
.bz-ferry-bob,.bz-wing,.bz-tail,.bz-eye{transform-box:fill-box}
.bz-ferry{animation:bz-sail 46s linear -14s infinite}
.bz-ferry-bob{animation:bz-bob 3.2s ease-in-out infinite alternate;transform-origin:50% 100%}
.bz-flow{animation:bz-flow 9s linear infinite}
.bz-flow2{animation:bz-flow 14s linear infinite reverse}
.bz-glint{animation:bz-glint 3.6s ease-in-out infinite alternate}
.bz-sun{animation:bz-sink 24s ease-in-out infinite alternate}
.bz-cloud{animation:bz-drift 60s linear infinite alternate}
.bz-cloud2{animation:bz-drift 80s linear infinite alternate-reverse}
.bz-gull{animation:bz-glide 18s ease-in-out infinite alternate}
.bz-wing{animation:bz-flap .9s ease-in-out infinite alternate;transform-origin:50% 100%}
.bz-tail{animation:bz-tail 2.8s ease-in-out infinite;transform-origin:0% 50%}
.bz-eye{animation:bz-blink 5.5s infinite;transform-origin:50% 50%}
.bz-lights{animation:bz-lights 5s ease-in-out infinite alternate}
@keyframes bz-sail{from{transform:translateX(-160px)}to{transform:translateX(960px)}}
@keyframes bz-bob{from{transform:translateY(0) rotate(-.6deg)}to{transform:translateY(1.5px) rotate(.6deg)}}
@keyframes bz-flow{from{transform:translateX(0)}to{transform:translateX(-120px)}}
@keyframes bz-glint{from{opacity:.55}to{opacity:1}}
@keyframes bz-sink{from{transform:translateY(0)}to{transform:translateY(10px)}}
@keyframes bz-drift{from{transform:translateX(-30px)}to{transform:translateX(40px)}}
@keyframes bz-glide{0%{transform:translate(0,0)}50%{transform:translate(40px,-10px)}100%{transform:translate(90px,6px)}}
@keyframes bz-flap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}
@keyframes bz-tail{0%,100%{transform:rotate(0)}40%{transform:rotate(-7deg)}60%{transform:rotate(4deg)}}
@keyframes bz-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes bz-lights{from{opacity:.6}to{opacity:1}}
.bz.paused *,.bz-paused .bz *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.bz *{animation:none!important}}
`;

const C = {
  sky: ['#0F2F72', '#3456A6', '#9C7BA8', '#EFA24C', '#FCD47C'],
  sun: '#FFE7A6',
  far: '#5E5A8E',
  pen: '#2A2550',
  near: '#17142A',
  sea: ['#1C6E8C', '#0B2A50'],
  glint: '#FFD677',
  ferry: '#F8F5EE',
  tulip: '#B8283A',
};

/**
 * Sahnenin SVG'si. id: aynı sayfada birden fazla sahne olursa çakışmasın diye gradyan önekleri.
 * cat: rıhtımdaki kedi görünsün mü.
 */
export function bosphorusSvg(opts: { id?: string; attrs?: string; cat?: boolean } = {}): string {
  const id = opts.id ?? 'bz';
  const W = 800;
  const H = 400;
  const HORIZON = 300;
  // yarımada: skyline koordinatlarından ölçekle (taban G → ufuk)
  const ps = 0.9;
  const pen = `translate(150 ${HORIZON - G * ps}) scale(${ps})`;
  const galataT = `translate(-20 ${HORIZON - 24 - G * 1.25}) scale(1.25)`;
  const cat = opts.cat !== false;
  // ışıltılar: güneşin altında kısa çizgiler
  const glints = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => {
      const y = HORIZON + 8 + i * 11;
      const w = 70 - i * 6 + (i % 2) * 14;
      return `<path d="M${560 - w / 2} ${y}h${w}"/>`;
    })
    .join('');
  const ripples = Array.from({ length: 14 }, (_, i) => {
    const y = HORIZON + 14 + (i % 7) * 13;
    const x = (i * 137) % 920 - 60;
    return `<path d="M${x} ${y}h${30 + (i % 4) * 14}"/>`;
  }).join('');
  const gull = (x: number, y: number, s: number, d = 18) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="bz-gull" style="animation-duration:${d}s;animation-delay:-${Math.round(d / 3)}s"><path class="bz-wing" d="M-10 0q5-6 10 0q5-6 10 0" fill="none" stroke="${C.near}" stroke-width="1.6" stroke-linecap="round"/></g></g>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="bz" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" ${opts.attrs ?? ''}>` +
    `<style>${STYLE}</style>` +
    `<defs>` +
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">${C.sky.map((c, i) => `<stop offset="${[0, 0.38, 0.58, 0.82, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>` +
    `<radialGradient id="${id}-glow" cx="560" cy="282" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.sun}" stop-opacity=".95"/><stop offset=".3" stop-color="${C.sun}" stop-opacity=".35"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sea[0]}"/><stop offset="1" stop-color="${C.sea[1]}"/></linearGradient>` +
    `<radialGradient id="${id}-seaglow" cx=".5" cy="0" r="1"><stop offset="0" stop-color="${C.glint}" stop-opacity=".45"/><stop offset=".48" stop-color="${C.glint}" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#${id}-sky)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#${id}-glow)"/>` +
    // bulutlar: altından güneşle aydınlanan ince şeritler
    `<g class="bz-cloud" opacity=".55"><rect x="70" y="88" width="220" height="7" rx="3.5" fill="#F6C27A"/><rect x="120" y="98" width="150" height="5" rx="2.5" fill="#E7A86C" opacity=".8"/></g>` +
    `<g class="bz-cloud2" opacity=".45"><rect x="470" y="140" width="250" height="6" rx="3" fill="#FAD08A"/><rect x="540" y="150" width="140" height="4" rx="2" fill="#F0B477"/></g>` +
    `<g class="bz-sun"><circle cx="560" cy="282" r="34" fill="${C.sun}"/></g>` +
    // Anadolu kıyısı (uzak, soluk)
    `<path d="M600 ${HORIZON}C640 288 700 284 760 286S800 290 800 290V${HORIZON}Z" fill="${C.far}" opacity=".55"/>` +
    `<g transform="translate(150 ${HORIZON - 16 - G * 0.42}) scale(.42)" fill="${C.far}" opacity=".5"><path d="${houses(1000, 1560, 5)}"/></g>` +
    // tarihî yarımada
    `<g transform="${pen}" fill="${C.pen}"><path d="${PENINSULA}"/></g>` +
    // akşam ışıkları: yarımadada birkaç sıcak nokta
    `<g class="bz-lights" fill="#FFD98A">${[198, 236, 262, 330, 352, 410, 470, 505].map((x, i) => `<rect x="${x}" y="${HORIZON - 6 - (i % 3) * 3}" width="2" height="2" rx=".5"/>`).join('')}</g>` +
    // deniz
    `<rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#${id}-sea)"/>` +
    `<path d="M430 ${HORIZON}A130 90 0 0 0 690 ${HORIZON}Z" fill="url(#${id}-seaglow)"/>` +
    `<g stroke="${C.glint}" stroke-linecap="round" stroke-width="2.4" class="bz-glint">${glints}</g>` +
    `<g class="bz-flow" stroke="#FFFFFF" stroke-opacity=".22" stroke-width="1.4" stroke-linecap="round">${ripples}</g>` +
    `<g class="bz-flow2" stroke="#9FD3DA" stroke-opacity=".25" stroke-width="1.2" stroke-linecap="round" transform="translate(40 6)">${ripples}</g>` +
    // Kız Kulesi
    `<g transform="translate(690 ${HORIZON + 10 - G}) " fill="${C.near}" opacity=".92"><path d="${MAIDEN}"/></g>` +
    `<g class="bz-lights" fill="#FFD98A"><rect x="688.5" y="${HORIZON - 22}" width="3" height="3" rx=".6"/></g>` +
    // vapur: beyaz gövde, lale kırmızısı şerit, siyah bacada beyaz bant, pencereler, köpük izi
    `<g class="bz-ferry"><g transform="translate(0 ${HORIZON + 40}) scale(.72)"><g class="bz-ferry-bob">` +
    `<path d="M-14 18h-46M-8 24h-70M-20 30h-36" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M0 12H112L102 26H10Z" fill="${C.ferry}"/><path d="M1 12H111L110 15H2Z" fill="${C.tulip}"/>` +
    `<rect x="12" y="1" width="86" height="11" rx="2" fill="#FFFFFF"/><rect x="22" y="-8" width="64" height="9" rx="2" fill="#EFEAE0"/>` +
    `<g fill="#24324A">${[18, 27, 36, 45, 54, 63, 72, 81, 90].map((x) => `<rect x="${x}" y="4" width="5" height="4" rx=".8"/>`).join('')}</g>` +
    `<rect x="50" y="-20" width="9" height="12" fill="${C.near}"/><rect x="50" y="-16" width="9" height="2.6" fill="#FFFFFF"/>` +
    `</g></g></g>` +
    // Galata yamacı (ön plan, sol)
    `<path d="M0 ${H}V250C60 245 130 245 176 252C214 260 238 284 250 ${H}Z" fill="${C.near}"/>` +
    `<g transform="${galataT}" fill="${C.near}"><path d="${galata(60)}"/></g>` +
    `<g transform="translate(0 ${252 - G})" fill="${C.near}"><path d="${GALATA_HOUSES}"/></g>` +
    `<g class="bz-lights" fill="#FFD98A"><rect x="49" y="196" width="2" height="5"/><rect x="58" y="196" width="2" height="5"/><rect x="67" y="196" width="2" height="5"/><rect x="120" y="262" width="3" height="3"/><rect x="160" y="270" width="3" height="3"/><rect x="30" y="268" width="3" height="3"/></g>` +
    // martılar
    gull(250, 120, 1.2) +
    gull(380, 70, 0.9, 23) +
    gull(620, 110, 1, 15) +
    gull(160, 160, 0.7, 27) +
    // rıhtım ve kedi (sağ ön)
    (cat
      ? `<path d="M520 ${H}V376H800V${H}Z" fill="${C.near}"/><path d="M520 376H800" stroke="#4A4466" stroke-width="2"/>` +
        `<rect x="560" y="362" width="12" height="14" rx="3" fill="${C.near}"/>` +
        // kedi sola, gün batımına bakıyor (logo silüeti aynalı)
        `<g transform="translate(748 ${376 - 420 * 0.17}) scale(-.17 .17)">` +
        `<path class="bz-tail" d="${CAT_TAIL}" fill="none" stroke="${C.near}" stroke-width="15" stroke-linecap="round"/>` +
        `<path d="${CAT_BODY}" fill="${C.near}"/>` +
        `<path d="${CAT_THIGH}" fill="none" stroke="#2B2742" stroke-width="5" stroke-linecap="round"/>` +
        `<ellipse class="bz-eye" cx="322" cy="128" rx="7" ry="4" fill="#F2C35B"/>` +
        `</g>`
      : '') +
    `</svg>`
  );
}
