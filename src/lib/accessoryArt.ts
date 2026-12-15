// Aksesuar çizimleri: ikon/çizgi film değil, ışık-gölge, doku ve parlama ile gerçekçi küçük
// illüstrasyonlar. Hepsi tek başına bir SVG belgesi (img/data URL olarak kullanılır, kimlikler çakışmaz).
// Renklerde yeşil yok (palet kuralı); bitki gereken yerde kuru çiçek/çini tonları kullanılır.

const n = (v: number) => Math.round(v * 10) / 10;

/** Hafif kumaş/kâğıt dokusu: ince gren, şeklin içinde kalır. */
const grain = (id: string, amount = 0.16, freq = 0.9) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" result="t"/>` +
  `<feColorMatrix in="t" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${amount} 0" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in" result="m"/>` +
  `<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="m"/></feMerge></filter>`;
const soft = (id: string, s = 1.2) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${s}"/></filter>`;
const svg = (vb: string, defs: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;

// Tekrarlanabilir "rastgele" (her çizimde aynı sonuç)
function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
}

export const BERET = svg(
  '0 0 120 80',
  `<radialGradient id="b" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#c25a6c"/><stop offset=".55" stop-color="#86283c"/><stop offset="1" stop-color="#4a1220"/></radialGradient>
   <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c1828"/><stop offset="1" stop-color="#3a0d18"/></linearGradient>${grain('g', 0.22, 1.2)}${soft('s', 3)}`,
  `<ellipse cx="60" cy="42" rx="54" ry="29" fill="url(#b)" filter="url(#g)"/>
   <path d="M14 50Q60 74 106 50Q104 62 60 68Q16 62 14 50Z" fill="url(#band)" filter="url(#g)"/>
   <path d="M22 40Q52 28 94 33" stroke="#2a0710" stroke-opacity=".18" stroke-width="2.5" fill="none" stroke-linecap="round"/>
   <ellipse cx="44" cy="31" rx="20" ry="7" fill="#fff" opacity=".16" filter="url(#s)"/>
   <path d="M59 15q1-7 7-9" stroke="#4a1220" stroke-width="4.5" fill="none" stroke-linecap="round"/>`,
);

export const FEZ = svg(
  '0 0 90 100',
  `<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e0d1b"/><stop offset=".32" stop-color="#bf2236"/><stop offset=".5" stop-color="#df4a5b"/><stop offset=".72" stop-color="#ac1c30"/><stop offset="1" stop-color="#5e0b17"/></linearGradient>${grain('g', 0.2, 1.3)}`,
  `<path d="M18 90L26 18Q45 12 64 18L72 90Q45 98 18 90Z" fill="url(#f)" filter="url(#g)"/>
   <ellipse cx="45" cy="17" rx="19" ry="5" fill="#8a1424"/>
   <ellipse cx="45" cy="16.4" rx="17" ry="3.8" fill="#a51a2e"/>
   <path d="M18 90Q45 98 72 90" stroke="#3e0710" stroke-width="3" fill="none" opacity=".6"/>
   <path d="M45 16Q62 18 66 40" stroke="#1b171d" stroke-width="2" fill="none"/>
   <circle cx="66" cy="41" r="3" fill="#2a2530"/>
   <g stroke="#26212b" stroke-width="1.1" stroke-linecap="round">${Array.from({ length: 13 }, (_, i) => `<path d="M66 43Q${n(60 + i)} 52 ${n(59 + i * 1.2)} ${n(62 + (i % 3))}"/>`).join('')}</g>
   <g stroke="#6a6270" stroke-width=".6" opacity=".7">${Array.from({ length: 5 }, (_, i) => `<path d="M66 44Q${62 + i * 2} 52 ${62 + i * 2.2} 60"/>`).join('')}</g>`,
);

export const SCARF = svg(
  '0 0 120 100',
  `<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c4ee"/><stop offset="1" stop-color="#7f90d2"/></linearGradient>
   <pattern id="rib" width="4" height="6" patternUnits="userSpaceOnUse"><path d="M1 0q1.6 3 0 6" stroke="#fff" stroke-opacity=".35" fill="none"/><path d="M3 0q-1.6 3 0 6" stroke="#2c3a80" stroke-opacity=".18" fill="none"/></pattern>
   <clipPath id="tail"><path d="M70 48L62 90L88 88L92 46Z"/></clipPath>${grain('g', 0.18, 1.4)}`,
  `<path d="M70 48L62 90L88 88L92 46Z" fill="url(#w)" filter="url(#g)"/><path d="M70 48L62 90L88 88L92 46Z" fill="url(#rib)"/>
   <g clip-path="url(#tail)"><rect x="56" y="62" width="40" height="6" fill="#f3ead8"/><rect x="56" y="74" width="40" height="6" fill="#f3ead8"/></g>
   <g stroke="#8a9ad8" stroke-width="1.6" stroke-linecap="round">${Array.from({ length: 9 }, (_, i) => `<path d="M${n(63.5 + i * 2.8)} ${n(89.8 - i * 0.2)}v8"/>`).join('')}</g>
   <path d="M6 12Q60 36 114 12L114 46Q60 70 6 46Z" fill="url(#w)" filter="url(#g)"/><path d="M6 12Q60 36 114 12L114 46Q60 70 6 46Z" fill="url(#rib)"/>
   <path d="M6 24Q60 48 114 24M6 35Q60 59 114 35" stroke="#fff" stroke-opacity=".18" stroke-width="1.2" fill="none"/><path d="M6 46Q60 70 114 46" stroke="#4b5aa8" stroke-opacity=".35" stroke-width="2" fill="none"/>
   <path d="M10 17Q60 40 110 17" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" fill="none"/>
   <path d="M68 52Q80 58 92 50" stroke="#33418c" stroke-opacity=".3" stroke-width="3" fill="none"/>`,
);

const sesame = (() => {
  const r = rng(11);
  return Array.from({ length: 54 }, () => {
    const a = r() * Math.PI * 2;
    const d = 26 + r() * 13;
    const x = 50 + Math.cos(a) * d;
    const y = 50 + Math.sin(a) * d;
    const rot = Math.round(r() * 180);
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="1.9" ry="1.05" transform="rotate(${rot} ${n(x)} ${n(y)})"/>`;
  }).join('');
})();
export const SIMIT = svg(
  '0 0 100 100',
  `<radialGradient id="d" cx="50" cy="50" r="41" gradientUnits="userSpaceOnUse"><stop offset=".52" stop-color="#7a3d14"/><stop offset=".62" stop-color="#b8692a"/><stop offset=".74" stop-color="#e0a25c"/><stop offset=".86" stop-color="#c07433"/><stop offset="1" stop-color="#7c3f15"/></radialGradient>
   <linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a1a06" stop-opacity=".25"/></linearGradient>${grain('g', 0.28, 1.6)}`,
  `<path d="M50 9a41 41 0 1 0 .01 0ZM50 29a21 21 0 1 1-.01 0Z" fill="url(#d)" fill-rule="evenodd" filter="url(#g)"/>
   <path d="M50 9a41 41 0 1 0 .01 0ZM50 29a21 21 0 1 1-.01 0Z" fill="url(#l)" fill-rule="evenodd"/>
   <circle cx="50" cy="50" r="31" fill="none" stroke="#5e2a0a" stroke-opacity=".28" stroke-width="2.2" stroke-dasharray="7 8" transform="rotate(20 50 50)"/>
   <g fill="#fbeccc" stroke="#c9a46a" stroke-width=".35">${sesame}</g>`,
);

export const TEA = svg(
  '0 0 80 112',
  `<radialGradient id="sa" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ee5262"/><stop offset="1" stop-color="#9c1625"/></radialGradient>
   <linearGradient id="tea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c23a1c"/><stop offset=".6" stop-color="#8c1b0a"/><stop offset="1" stop-color="#5e0f04"/></linearGradient>
   <clipPath id="gl"><path d="M20 14C22 34 31 40 31 52C31 64 18 72 20 92C21 98 30 100 40 100S59 98 60 92C62 72 49 64 49 52C49 40 58 34 60 14Z"/></clipPath>`,
  `<ellipse cx="40" cy="100" rx="37" ry="9.5" fill="url(#sa)"/><ellipse cx="40" cy="99" rx="35" ry="8" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"/>
   <ellipse cx="40" cy="99" rx="22" ry="4.6" fill="#b51f2f" stroke="#e0b44a" stroke-width="1"/>
   <g clip-path="url(#gl)"><rect x="0" y="26" width="80" height="80" fill="url(#tea)" opacity=".93"/><rect x="0" y="26" width="80" height="3" fill="#e0703f" opacity=".7"/></g>
   <path d="M20 14C22 34 31 40 31 52C31 64 18 72 20 92C21 98 30 100 40 100S59 98 60 92C62 72 49 64 49 52C49 40 58 34 60 14Z" fill="#fff" fill-opacity=".12" stroke="#dfe4ee" stroke-width="1.4"/>
   <ellipse cx="40" cy="14" rx="20" ry="3" fill="#fff" fill-opacity=".25" stroke="#eef1f7" stroke-width="1.2"/>
   <path d="M25 20C27 36 34 42 34 52" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" fill="none" stroke-linecap="round"/>
   <path d="M53 70C55 76 56 84 55 92" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/>`,
);

export const NAZAR = svg(
  '0 0 100 108',
  `<radialGradient id="o" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#4f8ef0"/><stop offset=".6" stop-color="#1f50bd"/><stop offset="1" stop-color="#0f2f7c"/></radialGradient>
   <radialGradient id="w" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe7f6"/></radialGradient>
   <radialGradient id="c" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#bfe2ff"/><stop offset="1" stop-color="#6fa8e6"/></radialGradient>${soft('s', 1.5)}`,
  `<path d="M50 2v10" stroke="#c9a14a" stroke-width="2.2"/><circle cx="50" cy="12" r="3.2" fill="none" stroke="#d9b45a" stroke-width="1.8"/>
   <circle cx="50" cy="60" r="44" fill="url(#o)"/><circle cx="50" cy="60" r="29" fill="url(#w)"/><circle cx="50" cy="60" r="19" fill="url(#c)"/><circle cx="50" cy="60" r="9.5" fill="#0d1530"/>
   <circle cx="50" cy="60" r="44" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>
   <ellipse cx="33" cy="38" rx="13" ry="6.5" fill="#fff" opacity=".7" transform="rotate(-35 33 38)" filter="url(#s)"/>
   <circle cx="46" cy="56" r="2.2" fill="#fff" opacity=".85"/>`,
);

/** Lale desenli İznik çinisi (yeşil yaprak yerine kobalt). */
export const TULIP = svg(
  '0 0 100 100',
  `<linearGradient id="gz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f1"/><stop offset="1" stop-color="#e9e2d3"/></linearGradient>
   <linearGradient id="sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <linearGradient id="pe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0484f"/><stop offset="1" stop-color="#a8222c"/></linearGradient>${grain('g', 0.12, 1.1)}`,
  `<rect x="3" y="3" width="94" height="94" rx="5" fill="url(#gz)" filter="url(#g)"/>
   <rect x="8" y="8" width="84" height="84" rx="3" fill="none" stroke="#2747a3" stroke-width="3.5"/>
   <rect x="12" y="12" width="76" height="76" rx="2" fill="none" stroke="#2747a3" stroke-opacity=".5" stroke-width="1"/>
   <path d="M50 78C48 64 50 56 50 48" stroke="#2747a3" stroke-width="2.6" fill="none"/>
   <path d="M50 70C40 66 30 56 26 44C36 48 44 56 50 66Z" fill="#2f55b8" stroke="#1b347c" stroke-width=".8"/>
   <path d="M50 66C60 60 68 52 72 40C62 44 54 52 50 62Z" fill="#2f55b8" stroke="#1b347c" stroke-width=".8"/>
   <path d="M50 50C40 48 34 38 36 22L43 29L50 16L57 29L64 22C66 38 60 48 50 50Z" fill="url(#pe)" stroke="#7a1520" stroke-width=".9"/>
   <path d="M50 48C45 44 44 34 46 26M50 48C55 44 56 34 54 26" stroke="#fff" stroke-opacity=".35" stroke-width="1" fill="none"/>
   <g fill="#2747a3"><circle cx="20" cy="20" r="2.4"/><circle cx="80" cy="20" r="2.4"/><circle cx="20" cy="80" r="2.4"/><circle cx="80" cy="80" r="2.4"/></g>
   <path d="M22 60l6 4M70 24l5 3M64 76l4-6" stroke="#9b917f" stroke-opacity=".35" stroke-width=".6"/>
   <rect x="3" y="3" width="94" height="94" rx="5" fill="url(#sh)"/>`,
);

export const GULL = svg(
  '0 0 124 92',
  `<radialGradient id="bd" cx=".55" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#eef0f4"/><stop offset="1" stop-color="#c9ced8"/></radialGradient>
   <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a4acba"/><stop offset="1" stop-color="#6c7587"/></linearGradient>
   <linearGradient id="bk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd75a"/><stop offset="1" stop-color="#e2a019"/></linearGradient>`,
  `<path d="M54 70L52 86M52 86l-5 3M52 86l5 2M66 70L68 86M68 86l-5 3M68 86l5 2" stroke="#e5a194" stroke-width="2.6" stroke-linecap="round" fill="none"/>
   <path d="M8 48C20 40 40 32 62 32C74 32 84 26 88 18C92 10 102 8 108 14C112 18 112 26 107 30C101 35 97 42 97 50C97 64 82 72 62 72C42 72 22 62 8 48Z" fill="url(#bd)"/>
   <path d="M28 44C44 36 66 36 84 44C80 56 64 62 46 62C34 62 20 56 6 50C14 47 22 46 28 44Z" fill="url(#wg)"/>
   <path d="M44 48C56 46 68 47 80 50" stroke="#fff" stroke-opacity=".4" stroke-width="1.2" fill="none"/>
   <path d="M6 50C12 48 18 47 26 46L22 55C15 55 10 53 6 50Z" fill="#1f232b"/>
   <circle cx="13" cy="50" r="1.4" fill="#fff"/><circle cx="20" cy="49.5" r="1.4" fill="#fff"/>
   <path d="M107 18L121 22L107 25Z" fill="url(#bk)"/><circle cx="116" cy="23" r="1.5" fill="#d23b2c"/>
   <circle cx="102" cy="17" r="2.6" fill="#f6d27a"/><circle cx="102" cy="17" r="1.7" fill="#14161b"/><circle cx="101.4" cy="16.4" r=".6" fill="#fff"/>`,
);

export const COFFEE = svg(
  '0 0 100 92',
  `<radialGradient id="sc" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8dce8"/></radialGradient>
   <linearGradient id="cp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9cfde"/><stop offset=".35" stop-color="#fff"/><stop offset=".6" stop-color="#fbfcff"/><stop offset="1" stop-color="#cdd3e2"/></linearGradient>
   <radialGradient id="cf" cx=".45" cy=".45" r=".6"><stop offset="0" stop-color="#b98458"/><stop offset=".7" stop-color="#7a4a2a"/><stop offset="1" stop-color="#3f2212"/></radialGradient>
   <clipPath id="cup"><path d="M24 34L28 70C29 76 38 78 50 78S71 76 72 70L76 34Z"/></clipPath>${soft('s', 1.6)}`,
  `<ellipse cx="50" cy="82" rx="46" ry="9" fill="url(#sc)"/><ellipse cx="50" cy="82" rx="45" ry="8.2" fill="none" stroke="#d4a63a" stroke-width="1.1"/>
   <ellipse cx="50" cy="80" rx="26" ry="4.6" fill="#e9ecf4"/>
   <path d="M75 40C92 40 92 62 72 63" stroke="#fff" stroke-width="6" fill="none"/><path d="M75 40C92 40 92 62 72 63" stroke="#c9cfde" stroke-width="1.6" fill="none"/>
   <path d="M24 34L28 70C29 76 38 78 50 78S71 76 72 70L76 34Z" fill="url(#cp)"/>
   <g clip-path="url(#cup)"><rect x="20" y="44" width="60" height="12" fill="#2747a3"/><g fill="#d9ad45">${Array.from({ length: 12 }, (_, i) => `<circle cx="${24 + i * 4.6}" cy="45.6" r=".9"/><circle cx="${26 + i * 4.6}" cy="54.4" r=".9"/>`).join('')}</g>
   <path d="M30 50q4-4 8 0t8 0 8 0 8 0 8 0" stroke="#f2d27a" stroke-width="1" fill="none"/></g>
   <ellipse cx="50" cy="34" rx="26" ry="5" fill="#fff" stroke="#d4a63a" stroke-width="1.2"/><ellipse cx="50" cy="35" rx="23" ry="3.8" fill="url(#cf)"/>
   <g fill="#d7b08a" opacity=".8"><circle cx="44" cy="35" r=".9"/><circle cx="52" cy="34.4" r=".7"/><circle cx="57" cy="35.6" r=".8"/><circle cx="47" cy="36.4" r=".6"/></g>
   <path d="M30 40C31 52 32 62 34 70" stroke="#fff" stroke-opacity=".9" stroke-width="2" fill="none"/>
   <path d="M42 26c-4-6 4-8 0-15M56 26c-4-6 4-8 0-15" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" fill="none" stroke-linecap="round" filter="url(#s)"/>`,
);

export const CROWN = svg(
  '0 0 100 76',
  `<linearGradient id="au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c0"/><stop offset=".28" stop-color="#f1c34e"/><stop offset=".55" stop-color="#b8870d"/><stop offset=".78" stop-color="#ffe08a"/><stop offset="1" stop-color="#9a6a08"/></linearGradient>
   <radialGradient id="ru" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#ff9aa8"/><stop offset=".5" stop-color="#d8253f"/><stop offset="1" stop-color="#7d0a1c"/></radialGradient>
   <radialGradient id="sa" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#a9c6ff"/><stop offset=".5" stop-color="#2b58d6"/><stop offset="1" stop-color="#0f2a7a"/></radialGradient>
   <radialGradient id="pe" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfc6b8"/></radialGradient>`,
  `<path d="M8 60L4 18L26 38L50 8L74 38L96 18L92 60Z" fill="url(#au)" stroke="#8a5e06" stroke-width="1.2" stroke-linejoin="round"/>
   <path d="M14 52L12 30L26 44L50 18L74 44L88 30L86 52" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" fill="none"/>
   <rect x="7" y="56" width="86" height="14" rx="3" fill="url(#au)" stroke="#8a5e06" stroke-width="1.2"/>
   <ellipse cx="50" cy="63" rx="6" ry="4.6" fill="url(#ru)"/><ellipse cx="28" cy="63" rx="4.4" ry="3.6" fill="url(#sa)"/><ellipse cx="72" cy="63" rx="4.4" ry="3.6" fill="url(#sa)"/>
   <ellipse cx="50" cy="38" rx="5" ry="6" fill="url(#ru)"/>
   <circle cx="4" cy="18" r="3.6" fill="url(#pe)"/><circle cx="50" cy="8" r="4" fill="url(#pe)"/><circle cx="96" cy="18" r="3.6" fill="url(#pe)"/>
   <g fill="#fff" opacity=".8"><circle cx="48" cy="61.5" r="1.2"/><circle cx="48.5" cy="36" r="1.2"/></g>`,
);

export const KASKET = svg(
  '0 0 120 74',
  `<linearGradient id="tw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#958d7e"/><stop offset="1" stop-color="#5c564b"/></linearGradient>
   <linearGradient id="vz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d574c"/><stop offset="1" stop-color="#3a352d"/></linearGradient>
   <pattern id="hb" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L3 0M3 6L6 0" stroke="#2f2a23" stroke-opacity=".35" stroke-width=".8"/><path d="M1.5 6L4.5 0" stroke="#d8cfbd" stroke-opacity=".25" stroke-width=".6"/></pattern>${grain('g', 0.25, 1.5)}`,
  `<path d="M10 46C10 22 34 8 64 8C92 8 112 20 112 34C112 42 106 46 96 46Z" fill="url(#tw)" filter="url(#g)"/><path d="M10 46C10 22 34 8 64 8C92 8 112 20 112 34C112 42 106 46 96 46Z" fill="url(#hb)"/>
   <path d="M30 42C34 26 48 14 66 10M58 44C60 30 70 18 84 12" stroke="#2f2a23" stroke-opacity=".35" stroke-width="1" fill="none" stroke-dasharray="2 1.5"/>
   <path d="M6 46C30 52 80 54 118 44C118 52 110 60 92 62C60 66 22 60 6 52Z" fill="url(#vz)" filter="url(#g)"/><path d="M6 46C30 52 80 54 118 44C118 52 110 60 92 62C60 66 22 60 6 52Z" fill="url(#hb)"/>
   <path d="M10 50C40 56 84 56 114 48" stroke="#2f2a23" stroke-opacity=".4" stroke-width="1" fill="none" stroke-dasharray="2 1.5"/>
   <ellipse cx="62" cy="9" rx="4" ry="2.4" fill="#4a453c"/>
   <path d="M24 30C34 20 50 14 70 13" stroke="#fff" stroke-opacity=".18" stroke-width="3" fill="none" stroke-linecap="round"/>`,
);

export const SAILOR = svg(
  '0 0 110 80',
  `<radialGradient id="cw" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d3d8e4"/></radialGradient>
   <linearGradient id="nv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3d78"/><stop offset="1" stop-color="#151f45"/></linearGradient>
   <linearGradient id="vi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4054"/><stop offset=".5" stop-color="#0d1018"/><stop offset="1" stop-color="#262a38"/></linearGradient>
   <linearGradient id="gd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8862a"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#b8862a"/></linearGradient>`,
  `<path d="M8 34C8 16 30 6 55 6S102 16 102 34C102 40 92 44 55 44S8 40 8 34Z" fill="url(#cw)"/>
   <path d="M20 22C30 14 44 11 58 11" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
   <path d="M16 38H94V54Q55 60 16 54Z" fill="url(#nv)"/>
   <path d="M18 50Q55 56 92 50" stroke="url(#gd)" stroke-width="2.2" fill="none"/>
   <path d="M47 36Q55 30 63 36L61 46Q55 49 49 46Z" fill="#f0d27a" stroke="#a8781c" stroke-width=".8"/>
   <path d="M55 37v8M51.5 39.5h7M51 43q4 3 8 0" stroke="#1d2a55" stroke-width="1.2" fill="none" stroke-linecap="round"/>
   <path d="M24 54C40 66 70 66 86 54C82 64 70 72 55 72S28 64 24 54Z" fill="url(#vi)"/>
   <path d="M34 60C44 65 62 65 74 60" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/>`,
);

const rose = (id: string, cx: number, cy: number, r: number, c1: string, c2: string) =>
  `<radialGradient id="${id}" cx=".45" cy=".4" r=".65"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>|` +
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/><path d="M${cx - r * 0.5} ${cy}a${r * 0.5} ${r * 0.5} 0 1 1 ${r * 0.6} ${r * 0.35}M${cx - r * 0.2} ${cy - r * 0.15}a${r * 0.25} ${r * 0.25} 0 1 1 ${r * 0.35} ${r * 0.2}M${cx - r * 0.85} ${cy + r * 0.2}q${r * 0.5} ${r * 0.7} ${r * 1.5} ${r * 0.1}" stroke="${c2}" stroke-opacity=".7" stroke-width="${n(r * 0.12)}" fill="none"/>`;
const roses = [
  rose('r1', 22, 34, 12, '#fbd2dc', '#d9788f'),
  rose('r2', 50, 26, 13.5, '#ffe2cc', '#e39468'),
  rose('r3', 77, 24, 15, '#fff4e4', '#d8b58a'),
  rose('r4', 104, 27, 13.5, '#ecdfff', '#a88bd9'),
  rose('r5', 128, 35, 11.5, '#fbd2dc', '#d9788f'),
];
/** Kuru çiçek tacı: pastel güller, kuru yapraklar ve pampas tüyleri. */
export const FLOWERS = svg(
  '0 0 150 62',
  roses.map((x) => x.split('|')[0]).join(''),
  `<path d="M4 48C40 28 110 28 146 48" stroke="#b89a74" stroke-width="3" fill="none"/><path d="M4 48C40 28 110 28 146 48" stroke="#e5d3b6" stroke-width="1" stroke-dasharray="3 3" fill="none"/>
   <g fill="#c9b49a" stroke="#9c8364" stroke-width=".6">${[[36, 34, -30], [64, 28, 20], [90, 27, -15], [114, 31, 30], [10, 40, -60], [136, 40, 60]].map(([x, y, a]) => `<path d="M${x} ${y}q6-8 14-6q-4 8-14 6z" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g>
   <g stroke="#efe3cc" stroke-width="1.2" stroke-linecap="round">${Array.from({ length: 18 }, (_, i) => `<path d="M${n(30 + i * 4.6)} ${n(30 - Math.sin(i) * 2)}l${n(Math.sin(i * 1.7) * 3)} -6"/>`).join('')}</g>
   ${roses.map((x) => x.split('|')[1]).join('')}
   <g fill="#fffaf0">${Array.from({ length: 14 }, (_, i) => `<circle cx="${n(14 + i * 9.4)}" cy="${n(38 - Math.abs(Math.sin(i)) * 10)}" r="1.4"/>`).join('')}</g>`,
);

export const GLASSES = svg(
  '0 0 130 48',
  `<pattern id="tt" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#6b3a1a"/><ellipse cx="4" cy="4" rx="4" ry="2.6" fill="#c98a3e"/><ellipse cx="11" cy="10" rx="3" ry="2" fill="#a8652a"/><ellipse cx="9" cy="3" rx="2" ry="1.4" fill="#3b1d0c"/><ellipse cx="3" cy="11" rx="2.4" ry="1.5" fill="#e0a85a"/></pattern>
   <radialGradient id="ln" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#cfe3ff" stop-opacity=".12"/></radialGradient>`,
  `<circle cx="34" cy="25" r="18" fill="url(#ln)" stroke="url(#tt)" stroke-width="5.5"/><circle cx="96" cy="25" r="18" fill="url(#ln)" stroke="url(#tt)" stroke-width="5.5"/>
   <path d="M51 22Q65 14 79 22" stroke="url(#tt)" stroke-width="4.5" fill="none"/>
   <path d="M16 20L2 16M114 20L128 16" stroke="url(#tt)" stroke-width="4" stroke-linecap="round"/>
   <path d="M24 16l9-5M86 16l9-5M27 22l12-7M89 22l12-7" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`,
);

export const SUNGLASSES = svg(
  '0 0 130 48',
  `<linearGradient id="tn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e87e9c"/><stop offset=".6" stop-color="#f5aebd"/><stop offset="1" stop-color="#fcd9c2"/></linearGradient>
   <linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#c9952a"/><stop offset="1" stop-color="#f4cf6a"/></linearGradient>`,
  `<path d="M10 12H56C57 30 49 40 33 40S9 30 10 12Z" fill="url(#tn)" fill-opacity=".92" stroke="url(#gd)" stroke-width="2.4"/>
   <path d="M74 12H120C121 30 113 40 97 40S73 30 74 12Z" fill="url(#tn)" fill-opacity=".92" stroke="url(#gd)" stroke-width="2.4"/>
   <path d="M56 15Q65 9 74 15M10 12L2 9M120 12L128 9" stroke="url(#gd)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
   <path d="M17 16l14 12M24 15l14 12M81 16l14 12M88 15l14 12" stroke="#fff" stroke-opacity=".5" stroke-width="2.2" stroke-linecap="round"/>`,
);

const strands = (() => {
  const r = rng(5);
  const out: string[] = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const t = r();
    const sx = 60 + side * (2 + t * 6);
    const ex = 60 + side * (28 + t * 28);
    const ey = 22 + r() * 8 - t * 6;
    out.push(`<path d="M${n(sx)} ${n(14 + r() * 6)}Q${n((sx + ex) / 2)} ${n(ey + 8)} ${n(ex)} ${n(ey)}"/>`);
  }
  return out.join('');
})();
export const MUSTACHE = svg(
  '0 0 120 44',
  `<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4238"/><stop offset="1" stop-color="#2a1b14"/></linearGradient>`,
  `<path d="M60 14C52 4 34 2 22 12C14 18 8 24 2 22C6 34 24 42 42 36C50 33 56 28 60 22C64 28 70 33 78 36C96 42 114 34 118 22C112 24 106 18 98 12C86 2 68 4 60 14Z" fill="url(#h)"/>
   <g stroke="#7a5e52" stroke-opacity=".55" stroke-width=".7" fill="none">${strands}</g>
   <path d="M30 16C38 10 48 10 54 16M90 16C82 10 72 10 66 16" stroke="#9c7d70" stroke-opacity=".5" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
);

export const BOWTIE = svg(
  '0 0 100 56',
  `<linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8505f"/><stop offset=".45" stop-color="#c41f35"/><stop offset=".55" stop-color="#d93448"/><stop offset="1" stop-color="#8a0f22"/></linearGradient>
   <linearGradient id="kn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d63044"/><stop offset="1" stop-color="#7d0b1d"/></linearGradient>`,
  `<path d="M50 28C38 18 22 8 10 8C4 16 4 40 10 48C22 48 38 38 50 28Z" fill="url(#st)"/>
   <path d="M50 28C62 18 78 8 90 8C96 16 96 40 90 48C78 48 62 38 50 28Z" fill="url(#st)"/>
   <path d="M14 14C24 20 34 24 44 26M14 42C24 36 34 32 44 30M86 14C76 20 66 24 56 26M86 42C76 36 66 32 56 30" stroke="#6e0a19" stroke-opacity=".45" stroke-width="1.2" fill="none"/>
   <path d="M12 12C20 14 28 18 36 22M88 12C80 14 72 18 64 22" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" fill="none" stroke-linecap="round"/>
   <rect x="42" y="18" width="16" height="20" rx="5" fill="url(#kn)"/><path d="M45 22q5 3 10 0M45 34q5-3 10 0" stroke="#5e0815" stroke-opacity=".5" fill="none"/>`,
);

export const BANDANA = svg(
  '0 0 100 74',
  `<linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a66cc"/><stop offset="1" stop-color="#1f3f96"/></linearGradient>
   <pattern id="pr" width="14" height="14" patternUnits="userSpaceOnUse"><g fill="#fff" fill-opacity=".85"><circle cx="7" cy="7" r="2.2"/><circle cx="7" cy="3.6" r="1.1"/><circle cx="7" cy="10.4" r="1.1"/><circle cx="3.6" cy="7" r="1.1"/><circle cx="10.4" cy="7" r="1.1"/></g><circle cx="7" cy="7" r=".9" fill="#e8394f"/><circle cx="0" cy="0" r=".9" fill="#fff" fill-opacity=".6"/><circle cx="14" cy="14" r=".9" fill="#fff" fill-opacity=".6"/></pattern>
   <linearGradient id="fd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>${grain('g', 0.16, 1.4)}`,
  `<path d="M4 8C30 18 70 18 96 8L54 68C52 71 48 71 46 68Z" fill="url(#cb)" filter="url(#g)"/><path d="M4 8C30 18 70 18 96 8L54 68C52 71 48 71 46 68Z" fill="url(#pr)"/>
   <path d="M4 8C30 18 70 18 96 8L54 68C52 71 48 71 46 68Z" fill="url(#fd)"/>
   <path d="M30 20Q42 36 48 60M70 20Q58 36 52 60" stroke="#0f2566" stroke-opacity=".28" stroke-width="2" fill="none"/>
   <path d="M4 8C30 18 70 18 96 8" stroke="#16307a" stroke-width="5" fill="none" stroke-linecap="round"/>`,
);

export const BELL = svg(
  '0 0 100 66',
  `<linearGradient id="le" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d79a68"/><stop offset="1" stop-color="#8a5a32"/></linearGradient>
   <radialGradient id="br" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff4c2"/><stop offset=".4" stop-color="#e0ad35"/><stop offset="1" stop-color="#7d5a0c"/></radialGradient>`,
  `<path d="M4 10C30 26 70 26 96 10" stroke="url(#le)" stroke-width="10" fill="none" stroke-linecap="round"/>
   <path d="M6 10C30 24 70 24 94 10" stroke="#f6e7cf" stroke-width=".9" stroke-dasharray="2.5 2.5" fill="none" transform="translate(0 -2.6)"/>
   <path d="M6 10C30 24 70 24 94 10" stroke="#f6e7cf" stroke-width=".9" stroke-dasharray="2.5 2.5" fill="none" transform="translate(0 2.6)"/>
   <circle cx="50" cy="26" r="4" fill="none" stroke="#b8861c" stroke-width="2.4"/>
   <circle cx="50" cy="44" r="16" fill="url(#br)"/>
   <path d="M36 42H64" stroke="#7d5a0c" stroke-opacity=".5" stroke-width="1.2"/>
   <path d="M50 46v10" stroke="#3e2c06" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="48" r="2.6" fill="#3e2c06"/>
   <ellipse cx="44" cy="36" rx="5" ry="3" fill="#fff" opacity=".7" transform="rotate(-30 44 36)"/>`,
);

export const FISH = svg(
  '0 0 124 60',
  `<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f5f8e"/><stop offset=".42" stop-color="#9fb2cc"/><stop offset=".55" stop-color="#dfe7f2"/><stop offset="1" stop-color="#f7f9fc"/></linearGradient>
   <pattern id="sc" width="6" height="5" patternUnits="userSpaceOnUse"><path d="M0 5a3 3 0 0 1 6 0" stroke="#2c4470" stroke-opacity=".25" fill="none" stroke-width=".7"/></pattern>
   <clipPath id="b"><path d="M8 30C22 12 60 8 90 26L96 30L90 34C60 52 22 48 8 30Z"/></clipPath>`,
  `<path d="M90 30L116 12C112 22 112 38 116 48Z" fill="#7f93b3" stroke="#4d6488" stroke-width=".8"/>
   <path d="M48 14C54 6 64 6 70 12Z" fill="#8ea2c2" opacity=".85"/><path d="M52 46C58 52 66 52 70 46Z" fill="#b9c7da" opacity=".85"/>
   <path d="M8 30C22 12 60 8 90 26L96 30L90 34C60 52 22 48 8 30Z" fill="url(#sk)"/>
   <g clip-path="url(#b)"><rect width="124" height="60" fill="url(#sc)"/><path d="M18 30C40 26 70 26 94 30" stroke="#6f86a8" stroke-width="1" fill="none"/></g>
   <path d="M28 20C26 26 26 34 28 40" stroke="#5a7299" stroke-opacity=".6" stroke-width="1.2" fill="none"/>
   <circle cx="18" cy="27" r="4.2" fill="#f2f0e6"/><circle cx="18" cy="27" r="2.6" fill="#10151f"/><circle cx="17" cy="26" r=".9" fill="#fff"/>
   <path d="M14 20C30 14 56 14 80 22" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none"/>`,
);

const cube = (x: number, y: number, s: number, top: string, left: string, right: string) =>
  `<path d="M${x} ${y}l${s} ${-s * 0.4}l${s} ${s * 0.4}l${-s} ${s * 0.4}Z" fill="${top}"/>` +
  `<path d="M${x} ${y}l${s} ${s * 0.4}v${s * 0.9}l${-s} ${-s * 0.4}Z" fill="${left}"/>` +
  `<path d="M${x + s} ${y + s * 0.4}l${s} ${-s * 0.4}v${s * 0.9}l${-s} ${s * 0.4}Z" fill="${right}"/>`;
export const LOKUM = svg(
  '0 0 110 78',
  `<radialGradient id="pl" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe3ee"/></radialGradient>
   <filter id="sugar" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="1" seed="3" result="t"/><feColorMatrix in="t" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -.75" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in" result="m"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="m"/></feMerge></filter>`,
  `<ellipse cx="55" cy="62" rx="52" ry="13" fill="url(#pl)"/><ellipse cx="55" cy="62" rx="50" ry="11.6" fill="none" stroke="#2747a3" stroke-width="1.6"/><ellipse cx="55" cy="61" rx="34" ry="6.5" fill="#eef1f7"/>
   <g filter="url(#sugar)">${cube(22, 44, 16, '#ffd3dc', '#e98aa0', '#d26c85')}${cube(56, 46, 16, '#fff1c6', '#ebcf7c', '#d6b45c')}${cube(38, 30, 16, '#fff6ec', '#e8d9c4', '#d4c0a4')}</g>`,
);

export const FERRY = svg(
  '0 0 132 78',
  `<linearGradient id="hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d6dbe6"/></linearGradient>
   <linearGradient id="wt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0f5"/><stop offset="1" stop-color="#bfe0f5" stop-opacity="0"/></linearGradient>
   <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc6e8"/><stop offset="1" stop-color="#3f5f8e"/></linearGradient>`,
  `<ellipse cx="66" cy="70" rx="62" ry="6" fill="url(#wt)"/>
   <path d="M6 48H126L114 66H18Z" fill="url(#hl)" stroke="#9aa3b5" stroke-width=".8"/>
   <path d="M12 58H120L114 66H18Z" fill="#1d2440"/><path d="M10 56H122" stroke="#c8323a" stroke-width="2"/>
   <rect x="20" y="32" width="92" height="16" rx="2" fill="url(#hl)" stroke="#9aa3b5" stroke-width=".8"/>
   <rect x="34" y="20" width="62" height="12" rx="2" fill="url(#hl)" stroke="#9aa3b5" stroke-width=".8"/>
   <g fill="url(#gl)">${Array.from({ length: 10 }, (_, i) => `<rect x="${24 + i * 8.6}" y="36" width="5.4" height="6" rx="1.2"/>`).join('')}${Array.from({ length: 6 }, (_, i) => `<rect x="${38 + i * 9.4}" y="23" width="5.4" height="5" rx="1.2"/>`).join('')}</g>
   <path d="M58 20L60 6H72L74 20Z" fill="#f1e3c2" stroke="#a8946a" stroke-width=".8"/><path d="M60 6H72L71.4 11H60.6Z" fill="#1d1f26"/>
   <path d="M98 20V4M98 4L108 8" stroke="#4a5266" stroke-width="1.2" fill="none"/>
   <path d="M22 50H110" stroke="#fff" stroke-opacity=".8" stroke-width="1"/>
   <circle cx="28" cy="52" r="2.4" fill="none" stroke="#e8573f" stroke-width="1.6"/>`,
);
