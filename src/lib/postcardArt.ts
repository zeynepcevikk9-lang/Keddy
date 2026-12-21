// İlçe kartpostalının resmi: kendi çizdiğimiz sade siluetler (lisans sorunu yok, ibadet yeri yok).
// Tek bir SVG dizesi üretilir: uygulamada satır içi gösterilir, paylaşım görselinde tuvale çizilir.
// Görünüm kutusu 300×200 (3:2). Simge, 160×140'lık yerel kutuda çizilir (yer çizgisi G = 118,
// skyline.ts ile aynı) ve kartın alt kısmına ölçeklenir. Yazı yok: yazılar HTML/tuvalde eklenir
// (SVG resim olarak çizilince web yazı tiplerini yükleyemez).

import type { District, Motif, Palette } from '../data/istanbulDistricts';
import { PALETTES } from '../data/istanbulDistricts';
import { bridge, G, galata, houses, maidensTower, mound, rect, tri } from './skyline';

export const ART_W = 300;
export const ART_H = 200;
/** Kart üzerinde yer/su çizgisi. */
const HORIZON = 150;

type Layer = { d: string; rule?: 'evenodd'; stroke?: boolean; soft?: boolean };
type MotifArt = { layers: Layer[]; k: number; x?: number; water: boolean };

const n = (v: number) => Math.round(v * 10) / 10;

/** Çam: üst üste üç üçgen ve ince gövde. */
function pine(x: number, base: number, h: number) {
  const w = h * 0.42;
  return [
    rect(x - 0.8, base - h * 0.1, x + 0.8, base),
    tri(x - w, base - h * 0.07, base - h * 0.62, x + w),
    tri(x - w * 0.8, base - h * 0.42, base - h * 0.85, x + w * 0.8),
    tri(x - w * 0.6, base - h * 0.66, base - h, x + w * 0.6),
  ].join('');
}

/** Oturan küçük kedi silueti (her kartpostalın köşesinde). base: patilerin oturduğu çizgi. */
export function catSilhouette(x: number, base: number, s = 1) {
  const p = (dx: number, dy: number) => `${n(x + dx * s)} ${n(base + dy * s)}`;
  return [
    `M${p(-5, 0)}C${p(-6, -6)} ${p(-4, -11)} ${p(-1, -12)}L${p(-2, -15)}L${p(0, -13.4)}L${p(2.2, -13.4)}L${p(3.6, -15.4)}L${p(3.4, -11.6)}C${p(5, -10)} ${p(5, -7)} ${p(3, -6)}C${p(5, -4)} ${p(5, -2)} ${p(4, 0)}Z`,
    // kuyruk
    `M${p(3.6, -0.2)}C${p(7, -0.4)} ${p(8.6, -2.4)} ${p(8, -5.4)}L${p(9, -5.6)}C${p(10, -2)} ${p(8, 0.8)} ${p(3.6, 0.9)}Z`,
  ].join('');
}

function arches(x0: number, x1: number, top: number, bottom: number, span: number, gap: number) {
  // Kemerli duvar: dış dikdörtgen + yarım daire açıklıklar (evenodd ile delik olur).
  const out = [rect(x0, top, x1, bottom)];
  const r = (span - gap) / 2;
  for (let x = x0 + gap; x + span - gap <= x1 - gap / 2; x += span) {
    out.push(`M${n(x)} ${n(bottom)}V${n(top + (bottom - top) * 0.35 + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + 2 * r)} ${n(top + (bottom - top) * 0.35 + r)}V${n(bottom)}Z`);
  }
  return out.join('');
}

const MOTIFS: Record<Motif, () => MotifArt> = {
  galata: () => ({ water: true, k: 1.4, layers: [{ d: houses(4, 66, 3) + galata(80) + houses(94, 156, 11) }] }),
  maiden: () => ({
    water: true,
    k: 2.3,
    x: -40,
    layers: [{ d: maidensTower(86) }, { d: `M40 ${G + 10}h20M100 ${G + 14}h26`, stroke: true }],
  }),
  bridge: () => ({ water: true, k: 1.15, layers: [{ d: bridge(0, 160) + houses(0, 22, 5) + houses(140, 160, 9) }] }),
  aqueduct: () => ({
    water: false,
    k: 1.1,
    layers: [
      { d: houses(0, 160, 21), soft: true },
      { d: arches(6, 154, 78, G, 20, 6) + arches(6, 154, 50, 78, 12, 4) + rect(4, 46, 156, 50), rule: 'evenodd' },
    ],
  }),
  ferry: () => ({
    water: true,
    k: 1.25,
    layers: [
      {
        d:
          `M16 ${G - 2}H146L134 ${G + 12}H30Z` +
          rect(30, G - 16, 132, G - 2) +
          [40, 50, 60, 70, 80, 90, 100, 110, 120].map((x) => rect(x, G - 12, x + 5, G - 7)).join('') +
          rect(46, G - 26, 116, G - 16) +
          [54, 64, 74, 84, 94, 104].map((x) => rect(x, G - 23, x + 5, G - 19)).join('') +
          rect(77, G - 40, 87, G - 26) +
          rect(100, G - 40, 101.4, G - 26),
        rule: 'evenodd',
      },
      { d: `M36 ${G + 18}h30M90 ${G + 16}h40M60 ${G + 21}h26`, stroke: true },
    ],
  }),
  fortress: () => {
    const merlons = (x0: number, x1: number, y: number) => {
      let s = '';
      for (let x = x0; x + 3 <= x1; x += 6) s += rect(x, y - 4, x + 3, y);
      return s;
    };
    return {
      water: true,
      k: 1.15,
      layers: [
        {
          d:
            rect(22, 44, 54, G) +
            tri(20, 44, 14, 56) +
            `M54 ${G}V86L104 72V${G}Z` +
            merlons(56, 102, 84) +
            rect(100, 60, 124, G) +
            tri(98, 60, 38, 126) +
            rect(124, 92, 150, G) +
            merlons(124, 150, 92) +
            rect(34, 66, 38, 74) +
            rect(110, 78, 114, 86),
          rule: 'evenodd',
        },
      ],
    };
  },
  lighthouse: () => ({
    water: true,
    k: 1.2,
    layers: [
      {
        d:
          `M0 ${G}V98Q28 88 64 92Q100 96 126 106Q146 112 160 ${G}Z` +
          `M72 93L75 44H87L90 93Z` +
          rect(71, 40, 91, 44) +
          rect(75, 28, 87, 40) +
          tri(73, 28, 18, 89) +
          rect(80.4, 12, 81.6, 18),
      },
      { d: 'M94 33L130 26M94 35L132 40M68 33L34 26M68 35L30 40', stroke: true },
    ],
  }),
  island: () => ({
    water: true,
    k: 1.15,
    layers: [
      { d: mound(52, G, 56, 30) + mound(126, G, 40, 18) },
      { d: pine(26, 100, 24) + pine(40, 92, 32) + pine(56, 90, 28) + pine(72, 96, 22) + pine(116, 104, 18) + pine(128, 103, 22) + pine(140, 108, 14) },
    ],
  }),
  plane: () => ({
    water: false,
    k: 1.15,
    layers: [
      { d: houses(0, 160, 13) },
      {
        d:
          `M36 44L118 34Q132 33 136 37Q134 42 120 44L40 52Q32 51 36 44Z` +
          `M76 46L62 66H70L94 44Z` +
          `M86 38L78 26H84L98 36Z` +
          `M42 46L30 28H38L54 45Z`,
      },
      { d: 'M136 38q8-2 16-8', stroke: true },
    ],
  }),
  shipyard: () => ({
    water: true,
    k: 1.15,
    layers: [
      {
        d:
          `M6 ${G - 4}H116L106 ${G + 12}H16Z` +
          rect(74, G - 22, 104, G - 4) +
          rect(80, G - 32, 96, G - 22) +
          rect(86, G - 42, 90, G - 32) +
          rect(122, 30, 128, G) +
          rect(70, 26, 152, 31) +
          rect(140, 31, 152, 40) +
          rect(92, 31, 93.2, 66) +
          rect(89, 66, 96, 69) +
          rect(30, 54, 34, G - 4) +
          rect(18, 50, 60, 54) +
          rect(44, 54, 45, 76),
      },
    ],
  }),
  cablecar: () => ({
    water: false,
    k: 1.1,
    layers: [
      { d: `M50 ${G}Q100 66 160 52V${G}Z` + houses(0, 58, 2) },
      { d: 'M4 98L158 26', stroke: true },
      {
        d:
          rect(46.6, 79, 47.6, 86) + `M40 86H54Q55 86 55 87V97Q55 98 54 98H40Q39 98 39 97V87Q39 86 40 86Z` +
          rect(106.6, 51, 107.6, 58) + `M100 58H114Q115 58 115 59V69Q115 70 114 70H100Q99 70 99 69V59Q99 58 100 58Z`,
      },
    ],
  }),
  towers: () => ({
    water: false,
    k: 1.1,
    layers: [
      {
        d:
          rect(14, 46, 30, G) +
          `M34 ${G}V30L54 22V${G}Z` +
          rect(58, 58, 72, G) +
          rect(76, 18, 96, G) +
          rect(85.4, 4, 86.6, 18) +
          `M100 ${G}V40Q110 30 120 40V${G}Z` +
          rect(124, 54, 142, G) +
          rect(146, 70, 158, G),
      },
      { d: houses(0, 160, 29), soft: true },
    ],
  }),
  lake: () => ({
    water: true,
    k: 1.15,
    layers: [
      { d: houses(30, 140, 8) },
      { d: `M66 ${G + 10}H88L84 ${G + 14}H70Z` + tri(74, G + 10, G - 4, 84) },
      { d: `M8 ${G + 22}q2-10 0-20M13 ${G + 22}q-2-12 2-24M18 ${G + 22}q1-8 4-14M146 ${G + 22}q-1-10 2-18M152 ${G + 22}q1-12-2-22`, stroke: true },
    ],
  }),
  forest: () => ({
    water: false,
    k: 1.1,
    layers: [
      { d: mound(50, G, 70, 22) + mound(130, G, 50, 16), soft: true },
      { d: [[16, 40], [30, 54], [46, 44], [62, 60], [80, 46], [98, 56], [114, 40], [130, 50], [146, 38]].map(([x, h]) => pine(x, G, h)).join('') },
    ],
  }),
  sea: () => ({
    water: true,
    k: 1.1,
    layers: [
      { d: houses(0, 70, 15) + rect(84, 86, 85.6, G) + `M80 86H90V89H80Z` },
      { d: tri(112, G + 6, G - 34, 130) + `M104 ${G + 6}H136L132 ${G + 12}H108Z` },
      { d: `M10 ${G + 16}h30M60 ${G + 20}h36M120 ${G + 18}h26`, stroke: true },
    ],
  }),
  archBridge: () => {
    let holes = '';
    for (let i = 0; i < 7; i++) {
      const cx = 14 + i * 22;
      holes += `M${cx - 8} ${G}V${G - 8}A8 8 0 0 1 ${cx + 8} ${G - 8}V${G}Z`;
    }
    return {
      water: true,
      k: 1.15,
      layers: [{ d: `M0 ${G}V96Q80 86 160 96V${G}Z` + holes, rule: 'evenodd' }, { d: houses(0, 30, 6) + houses(132, 160, 12), soft: true }],
    };
  },
  houses: () => ({
    water: false,
    k: 1.1,
    layers: [
      { d: rect(6, 60, 30, G) + rect(36, 50, 58, G) + rect(100, 56, 126, G) + rect(130, 66, 152, G), soft: true },
      { d: houses(0, 160, 37) },
      { d: 'M34 84Q60 92 96 84M44 88v5M58 90v6M74 90v5M86 87v5', stroke: true },
    ],
  }),
};

export function motifArt(m: Motif): MotifArt {
  return MOTIFS[m]();
}

export function paletteOf(d: District): Palette {
  return PALETTES[d.palette] ?? PALETTES[0];
}

/**
 * Kartpostalın resmi (yazısız). `uid` aynı sayfadaki kartların degrade kimlikleri çakışmasın diye.
 * `size` verilirse (tuval için) svg'ye genişlik/yükseklik yazılır.
 */
export function postcardArtSvg(d: District, uid: string, size?: { w: number; h: number }): string {
  const pal = paletteOf(d);
  const art = motifArt(d.motif);
  const k = art.k;
  const tx = art.x ?? ART_W / 2 - 80 * k;
  const ty = HORIZON - G * k;
  const sz = size ? ` width="${size.w}" height="${size.h}"` : '';
  const u = `pc${uid.replace(/[^a-z0-9]/gi, '')}`;
  const bandK = ART_W / 160;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART_W} ${ART_H}"${sz} preserveAspectRatio="xMidYMid slice">`,
    `<defs><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.sky[0]}"/><stop offset="1" stop-color="${pal.sky[1]}"/></linearGradient>`,
    `<linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.sea}"/><stop offset="1" stop-color="${pal.deep}" stop-opacity=".55"/></linearGradient></defs>`,
    `<rect width="${ART_W}" height="${ART_H}" fill="url(#${u}s)"/>`,
    // güneş: yumuşak hale ve disk
    `<circle cx="214" cy="92" r="40" fill="${pal.sun}" opacity=".45"/><circle cx="214" cy="92" r="25" fill="${pal.sun}"/>`,
    // uzak kıyı: soluk mahalle silueti
    `<g transform="translate(0 ${n(HORIZON - G * bandK * 0.55)}) scale(${n(bandK)} ${n(bandK * 0.55)})" fill="${pal.deep}" opacity=".13"><path d="${houses(0, 160, 41)}"/></g>`,
  );
  if (art.water) {
    parts.push(
      `<rect y="${HORIZON}" width="${ART_W}" height="${ART_H - HORIZON}" fill="url(#${u}w)"/>`,
      `<path d="M18 166h40M92 174h64M196 164h52M236 184h44M40 188h56" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
    );
  } else {
    parts.push(
      `<rect y="${HORIZON}" width="${ART_W}" height="${ART_H - HORIZON}" fill="${pal.sky[1]}"/>`,
      `<rect y="${HORIZON}" width="${ART_W}" height="${ART_H - HORIZON}" fill="${pal.deep}" opacity=".09"/>`,
      `<rect y="${HORIZON}" width="${ART_W}" height="1.2" fill="${pal.deep}" opacity=".25"/>`,
    );
  }
  parts.push(`<g transform="translate(${n(tx)} ${n(ty)}) scale(${k})">`);
  for (const l of art.layers) {
    if (l.stroke) parts.push(`<path d="${l.d}" fill="none" stroke="${pal.deep}" stroke-width="${n(1.3 / k)}" stroke-linecap="round" opacity=".7"/>`);
    else parts.push(`<path d="${l.d}" fill="${pal.deep}"${l.rule ? ` fill-rule="${l.rule}"` : ''} opacity="${l.soft ? '.3' : '.9'}"/>`);
  }
  parts.push('</g>');
  // martılar ve köşedeki kedi
  parts.push(
    `<path d="M150 42q4-4 8 0q4-4 8 0M176 30q3-3 6 0q3-3 6 0" stroke="${pal.deep}" stroke-opacity=".55" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
    `<path d="${catSilhouette(art.water ? 268 : 270, HORIZON + (art.water ? 0 : 14), 1.5)}" fill="${pal.ink}" opacity=".92"/>`,
  );
  if (art.water) parts.push(`<rect x="252" y="${HORIZON}" width="34" height="2.4" rx="1.2" fill="${pal.ink}" opacity=".5"/>`);
  parts.push('</svg>');
  return parts.join('');
}
