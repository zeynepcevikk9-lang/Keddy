// Keddy kapak sahnesi: "Kedi + şehir". Kendi çizdiğimiz hareketli İstanbul sahnesi (lisans sorunu yok).
// Önde rıhtımda oturan büyük, tatlı bir tekir kedi; yanında ince belli çay bardağı ve simit.
// Arkada Galata Kulesi ve renkli yamaç evleri, sahil yolunda kırmızı nostaljik tramvay,
// Boğaz'da vapur ve martılar; tarihî yarımada uzakta, küçük ve soluk bir detay.
//
// Tek kaynak: hem React (components/Bosphorus.tsx) hem açılış ekranı (vite.config.ts index.html'e basar).
// Hareketler yalnızca transform/opacity ile ve SVG'nin kendi <style>'ında; "hareketi azalt" tercihinde
// ve .paused sınıfında (ekran dışı ya da sekme gizli) durur.

import { CAT_COLORS, catFace } from './catFace';
import { G, galata, SKYLINE_LAND } from './skyline';

const STYLE = `
.bz{display:block;width:100%;height:100%}
.bz-wing,.bz-tail,.bz-eyes,.bz-ear-r,.bz-steam,.bz-bob,.bz-head{transform-box:fill-box}
.bz-ferry{animation:bz-sail 50s linear -18s infinite}
.bz-bob{animation:bz-bob 3.2s ease-in-out infinite alternate;transform-origin:50% 100%}
.bz-tram{animation:bz-tram 22s ease-in-out infinite alternate}
.bz-flow{animation:bz-flow 10s linear infinite}
.bz-cloud{animation:bz-drift 70s linear infinite alternate}
.bz-cloud2{animation:bz-drift 90s linear infinite alternate-reverse}
.bz-gull{animation:bz-glide 18s ease-in-out infinite alternate}
.bz-wing{animation:bz-flap .8s ease-in-out infinite alternate;transform-origin:50% 100%}
.bz-tail{animation:bz-tail 3.2s ease-in-out infinite;transform-origin:0% 100%}
.bz-eyes{animation:bz-blink 5s infinite;transform-origin:50% 50%}
.bz-ear-r{animation:bz-ear 6.5s infinite;transform-origin:20% 100%}
.bz-head{animation:bz-tilt 9s ease-in-out infinite;transform-origin:50% 90%}
.bz-steam{animation:bz-steam 3s ease-in-out infinite;transform-origin:50% 100%}
.bz-steam2{animation-delay:-1.5s}
@keyframes bz-sail{from{transform:translateX(-200px)}to{transform:translateX(1000px)}}
@keyframes bz-bob{from{transform:translateY(0) rotate(-.6deg)}to{transform:translateY(1.5px) rotate(.6deg)}}
@keyframes bz-tram{0%,12%{transform:translateX(0)}88%,100%{transform:translateX(150px)}}
@keyframes bz-flow{from{transform:translateX(0)}to{transform:translateX(-120px)}}
@keyframes bz-drift{from{transform:translateX(-30px)}to{transform:translateX(40px)}}
@keyframes bz-glide{0%{transform:translate(0,0)}50%{transform:translate(40px,-12px)}100%{transform:translate(90px,4px)}}
@keyframes bz-flap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}
@keyframes bz-tail{0%,100%{transform:rotate(0)}35%{transform:rotate(-9deg)}60%{transform:rotate(5deg)}}
@keyframes bz-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
@keyframes bz-ear{0%,84%,100%{transform:rotate(0)}87%{transform:rotate(14deg)}90%{transform:rotate(0)}93%{transform:rotate(10deg)}96%{transform:rotate(0)}}
@keyframes bz-tilt{0%,40%,100%{transform:rotate(0)}50%,70%{transform:rotate(-5deg)}}
@keyframes bz-steam{0%{opacity:0;transform:translateY(4px) scaleX(.9)}40%{opacity:.7}100%{opacity:0;transform:translateY(-14px) scaleX(1.1)}}
.bz.paused *,.bz-paused .bz *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.bz *{animation:none!important}}
`;

/** Sahnenin renkleri: gün batımı (altın/mercan) ile turkuaz-lacivert Boğaz. */
export const COVER_COLORS = {
  skyTop: '#5A6BB0',
  sky: ['#5A6BB0', '#C97C9A', '#F59A7A', '#FFCB7A'],
  sun: '#FFE7A8',
  sea: ['#2FA7B4', '#1B4F80'],
  far: '#9A7FA8',
  hill: '#4E8C78',
  cat: CAT_COLORS,
};
const C = COVER_COLORS;

// Renkli yamaç evleri (Balat/Galata tonları)
const HOUSE_COLORS = ['#C8553D', '#E7B04B', '#2E8C8C', '#F3E6CF', '#B43E4E', '#6D8FC7', '#D9874A', '#F4D8A8', '#3F7F6E'];

function colorfulHouses(x0: number, x1: number, base: number, seed: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const out: string[] = [];
  let x = x0;
  let i = seed;
  const f = (v: number) => v.toFixed(1);
  while (x < x1) {
    const w = 16 + rnd() * 12;
    const h = 18 + rnd() * 20;
    const col = HOUSE_COLORS[i++ % HOUSE_COLORS.length];
    const y = base - h;
    out.push(
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h + 30)}" fill="${col}"/>` +
        `<path d="M${f(x - 2)} ${f(y)}L${f(x + w / 2)} ${f(y - 8)}L${f(x + w + 2)} ${f(y)}Z" fill="#A4483A"/>` +
        `<rect x="${f(x + w * 0.22)}" y="${f(y + 5)}" width="${f(w * 0.2)}" height="5" fill="#FFF6DF" opacity=".9"/>` +
        `<rect x="${f(x + w * 0.58)}" y="${f(y + 5)}" width="${f(w * 0.2)}" height="5" fill="#FFF6DF" opacity=".9"/>`,
    );
    x += w + 1.5;
  }
  return out.join('');
}

/** Yuvarlak, tatlı, önden oturan sarman kedi. (0,0) = oturduğu noktanın ortası. */
function cat() {
  const k = C.cat;
  return (
    // kuyruk: sağdan kıvrılıp yukarı kalkar
    `<g class="bz-tail"><path d="M46 -16C100 -14 112 -58 88 -92" fill="none" stroke="${k.fur}" stroke-width="22" stroke-linecap="round"/>` +
    `<path d="M72 -22l9 9M94 -46l12 3M98 -72l12 -2" stroke="${k.dark}" stroke-width="6" stroke-linecap="round"/></g>` +
    // gövde: yumurta gibi yuvarlak
    `<path d="M-66 -2C-78 -70 -44 -116 0 -116C44 -116 78 -70 66 -2C44 6 -44 6 -66 -2Z" fill="${k.fur}"/>` +
    `<path d="M-68 -40q14 3 22 -6M-66 -68q13 3 19 -6M68 -40q-14 3 -22 -6M66 -68q-13 3 -19 -6" fill="none" stroke="${k.dark}" stroke-width="6" stroke-linecap="round" opacity=".7"/>` +
    `<ellipse cx="0" cy="-48" rx="32" ry="44" fill="${k.white}"/>` +
    // patiler
    `<ellipse cx="-24" cy="-6" rx="20" ry="12" fill="${k.white}"/><ellipse cx="24" cy="-6" rx="20" ry="12" fill="${k.white}"/>` +
    `<path d="M-30 -3v-5M-24 -2v-6M-18 -3v-5M18 -3v-5M24 -2v-6M30 -3v-5" stroke="#E7D3BF" stroke-width="1.8" stroke-linecap="round"/>` +
    // baş: büyük ve yuvarlak
    `<g class="bz-head"><g transform="translate(0 -150)">${catFace({ anim: true })}` +
    `</g></g>`
  );
}

/** İnce belli çay bardağı tabağıyla ve bir simit. (0,0) = masanın üstü. */
function teaAndSimit() {
  const sesame = [[-16, -4], [-10, -8], [-2, -9], [8, -8], [15, -5], [18, 0], [-19, 1], [-8, 4], [6, 4]];
  return (
    `<ellipse cx="0" cy="-2" rx="26" ry="6" fill="#B8283A"/><ellipse cx="0" cy="-4" rx="22" ry="4.5" fill="#D9475A"/>` +
    `<path d="M-12 -46C-12 -36 -6 -30 -7 -24C-8 -16 -11 -10 -9 -4H9C11 -10 8 -16 7 -24C6 -30 12 -36 12 -46Z" fill="#FFFFFF" opacity=".55"/>` +
    `<path d="M-11 -38C-10 -33 -6 -29 -7 -24C-8 -16 -10 -10 -8.5 -5H8.5C10 -10 8 -16 7 -24C6 -29 10 -33 11 -38Z" fill="#B3471D"/>` +
    `<path d="M-7 -34c1 6 2 10 0 22" stroke="#FFFFFF" stroke-width="2" opacity=".6" stroke-linecap="round" fill="none"/>` +
    `<path class="bz-steam" d="M-4 -52c-4-6 4-10 0-16" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".7"/>` +
    `<path class="bz-steam bz-steam2" d="M5 -52c-4-6 4-10 0-16" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".7"/>` +
    `<g transform="translate(-62 -6)"><ellipse cx="0" cy="0" rx="26" ry="11" fill="#B86E2E"/><ellipse cx="0" cy="-2" rx="24" ry="9.5" fill="#D08A3E"/><ellipse cx="0" cy="-1" rx="10" ry="3.6" fill="#E9D6B6"/>` +
    `<g fill="#FFF1D2">${sesame.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry=".8"/>`).join('')}</g></g>`
  );
}

/** Kırmızı nostaljik tramvay. (0,0) = rayın sol ucu. */
function tram() {
  return (
    `<path d="M14 -46H62M38 -46l-10 -8M38 -46l10 -8" stroke="#3A3029" stroke-width="1.5" fill="none"/>` +
    `<rect x="0" y="-44" width="76" height="38" rx="6" fill="#C42E2E"/>` +
    `<rect x="0" y="-18" width="76" height="6" fill="#F4E8D0"/>` +
    `<g fill="#FFF4DA">${[6, 22, 38, 54].map((x) => `<rect x="${x}" y="-38" width="12" height="14" rx="2"/>`).join('')}</g>` +
    `<rect x="66" y="-38" width="6" height="26" rx="1.5" fill="#8E1F23"/>` +
    `<circle cx="16" cy="-5" r="5" fill="#2B2622"/><circle cx="60" cy="-5" r="5" fill="#2B2622"/>`
  );
}

/**
 * Sahnenin SVG'si. id: aynı sayfada birden fazla sahne olursa gradyanlar çakışmasın.
 * cat: önde kedi, çay ve simit görünsün mü. slice: kutuyu doldur (kenarlardan kırp; kedi ortada kalır).
 */
export function bosphorusSvg(opts: { id?: string; attrs?: string; cat?: boolean; slice?: boolean } = {}): string {
  const id = opts.id ?? 'bz';
  const W = 800;
  const H = 400;
  const SEA = 270;
  const showCat = opts.cat !== false;
  const ripples = Array.from({ length: 16 }, (_, i) => {
    const y = SEA + 14 + (i % 8) * 12;
    const x = ((i * 137) % 920) - 60;
    return `<path d="M${x} ${y}h${26 + (i % 4) * 14}"/>`;
  }).join('');
  const gull = (x: number, y: number, s: number, d: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="bz-gull" style="animation-duration:${d}s;animation-delay:-${Math.round(d / 3)}s">` +
    `<path class="bz-wing" d="M-12 0q6-8 12 0q6-8 12 0" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M-12 0q2-3 4-3M12 0q-2-3-4-3" stroke="#6B7787" stroke-width="2" stroke-linecap="round" fill="none"/></g></g>`;
  const galataT = `translate(40 ${200 - G * 1.05}) scale(1.05)`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="bz" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax ${opts.slice ? 'slice' : 'meet'}" ${opts.attrs ?? ''}>` +
    `<style>${STYLE}</style>` +
    `<defs>` +
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">${C.sky.map((c, i) => `<stop offset="${[0, 0.45, 0.8, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>` +
    `<radialGradient id="${id}-glow" cx="610" cy="262" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.sun}" stop-opacity=".95"/><stop offset=".35" stop-color="${C.sun}" stop-opacity=".35"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sea[0]}"/><stop offset="1" stop-color="${C.sea[1]}"/></linearGradient>` +
    `</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#${id}-sky)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#${id}-glow)"/>` +
    `<circle cx="610" cy="258" r="34" fill="${C.sun}"/>` +
    `<g class="bz-cloud" fill="#FFE3D6" opacity=".75"><ellipse cx="170" cy="70" rx="46" ry="14"/><ellipse cx="200" cy="60" rx="30" ry="16"/><ellipse cx="146" cy="64" rx="22" ry="11"/></g>` +
    `<g class="bz-cloud2" fill="#FFE3D6" opacity=".6"><ellipse cx="480" cy="100" rx="40" ry="11"/><ellipse cx="505" cy="92" rx="24" ry="12"/></g>` +
    // uzakta tarihî yarımada: küçük, soluk detay
    `<g transform="translate(520 ${SEA - G * 0.36}) scale(.36)" fill="${C.far}" opacity=".5"><path d="${SKYLINE_LAND}"/></g>` +
    // deniz
    `<rect y="${SEA}" width="${W}" height="${H - SEA}" fill="url(#${id}-sea)"/>` +
    `<g fill="${C.sun}" opacity=".55"><rect x="566" y="${SEA + 8}" width="88" height="3" rx="1.5"/><rect x="580" y="${SEA + 18}" width="60" height="3" rx="1.5"/><rect x="592" y="${SEA + 28}" width="36" height="3" rx="1.5"/></g>` +
    `<g class="bz-flow" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round">${ripples}</g>` +
    // vapur
    `<g class="bz-ferry"><g transform="translate(0 ${SEA + 24}) scale(.62)"><g class="bz-bob">` +
    `<path d="M-14 18h-46M-8 24h-70M-20 30h-36" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M0 12H112L102 26H10Z" fill="#FFFFFF"/><path d="M1 12H111L110 15H2Z" fill="#B8283A"/>` +
    `<rect x="12" y="1" width="86" height="11" rx="2" fill="#FFFFFF"/><rect x="22" y="-8" width="64" height="9" rx="2" fill="#F1ECE1"/>` +
    `<g fill="#2C5D86">${[18, 27, 36, 45, 54, 63, 72, 81, 90].map((x) => `<rect x="${x}" y="4" width="5" height="4" rx=".8"/>`).join('')}</g>` +
    `<rect x="50" y="-20" width="9" height="12" fill="#2B2622"/><rect x="50" y="-16" width="9" height="2.6" fill="#FFFFFF"/>` +
    `</g></g></g>` +
    // Galata yamacı: yeşil tepe, kule, renkli evler
    `<path d="M0 ${SEA + 40}V200C50 180 120 176 190 192C232 202 262 230 282 ${SEA + 40}Z" fill="${C.hill}"/>` +
    `<g transform="${galataT}" fill="#EFE3CC"><path d="${galata(60)}"/></g>` +
    `<g transform="${galataT}"><path d="M48 41L60 12L72 41Z" fill="#4E6A8E"/><rect x="51" y="62" width="2.5" height="6" fill="#8E7E66"/><rect x="58.8" y="62" width="2.5" height="6" fill="#8E7E66"/><rect x="66.5" y="62" width="2.5" height="6" fill="#8E7E66"/></g>` +
    colorfulHouses(-4, 30, 214, 3) +
    colorfulHouses(92, 160, 206, 7) +
    colorfulHouses(150, 250, 236, 5) +
    colorfulHouses(-6, 272, 266, 11) +
    // sahil yolu ve tramvay
    `<rect x="0" y="${SEA + 20}" width="300" height="10" fill="#EBCFA2"/><path d="M0 ${SEA + 30}H300" stroke="#8E7E66" stroke-width="2"/>` +
    `<g class="bz-tram"><g transform="translate(14 ${SEA + 26})">${tram()}</g></g>` +
    `<path d="M0 ${SEA + 31}V${H}H300C292 ${SEA + 70} 284 ${SEA + 46} 300 ${SEA + 31}Z" fill="#D9B48A"/>` +
    // martılar
    gull(300, 120, 1.1, 18) +
    gull(420, 70, 0.9, 23) +
    gull(700, 190, 1, 15) +
    gull(250, 150, 0.75, 27) +
    // rıhtım, kedi, çay ve simit
    (showCat
      ? `<path d="M286 ${H}V366C440 356 640 356 800 362V${H}Z" fill="#E6C79E"/><path d="M286 366C440 356 640 356 800 362" fill="none" stroke="#F5DDB8" stroke-width="3"/>` +
        `<g fill="#CFAE84" opacity=".7"><rect x="330" y="376" width="70" height="3" rx="1.5"/><rect x="600" y="382" width="90" height="3" rx="1.5"/></g>` +
        `<ellipse cx="410" cy="370" rx="84" ry="8" fill="#3A3029" opacity=".18"/>` +
        `<g transform="translate(410 368)">${cat()}</g>` +
        `<g transform="translate(640 368)">${teaAndSimit()}</g>`
      : '') +
    `</svg>`
  );
}

/**
 * Küçük sahneler (semt/rota kartları, sayfa başları) için renkli kıyı şeridi: yeşil tepe, Galata Kulesi,
 * rengârenk evler (Galata Kulesi yalnızca tower=true iken, ör. Galata/Karaköy/Cihangir). Cami yok. 640 genişliğinde, taban y = base. seed ile her kartta biraz farklı.
 */
export function townStrip(seed = 0, base = 250, tower = false): string {
  const gx = 60 + ((seed * 137) % 420);
  const top = base - 60;
  const galataT = `translate(${gx - 60 * 0.9} ${top - G * 0.9 + 22}) scale(.9)`;
  return (
    `<path d="M-10 ${base}V${top + 10}C${gx - 160} ${top - 14} ${gx - 40} ${top - 22} ${gx + 30} ${top - 6}C${gx + 120} ${top + 12} ${gx + 220} ${top + 4} 660 ${top + 18}V${base}Z" fill="${C.hill}"/>` +
    (tower
      ? `<g transform="${galataT}" fill="#EFE3CC"><path d="${galata(60)}"/></g>` +
        `<g transform="${galataT}"><path d="M48 41L60 12L72 41Z" fill="#4E6A8E"/></g>`
      : '') +
    colorfulHouses(-10, gx - 18, top + 26, seed + 3) +
    colorfulHouses(gx + 18, 650, top + 30, seed + 7) +
    colorfulHouses(-14, 660, base - 4, seed + 11)
  );
}
