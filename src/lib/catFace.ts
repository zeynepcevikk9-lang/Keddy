// Keddy'nin yuvarlak, tatlı sarman kedisinin yüzü. Kapak sahnesi (bosphorus.ts) ve logo (logo.ts)
// aynı çizimi kullanır. (0,0) = yüzün ortası; genişlik ~148, kulak ucu y = -86, çene y = 58.

export const CAT_COLORS = {
  fur: '#EFA25A',
  dark: '#C9682F',
  white: '#FFF8EE',
  eye: '#2A2320',
  inner: '#F6B8A6',
  nose: '#E77F7F',
  blush: '#FF8F86',
} as const;

/** anim: kapak sahnesindeki göz kırpma ve kulak oynatma sınıflarını ekler. */
export function catFace(opts: { anim?: boolean; whiskers?: boolean } = {}): string {
  const k = CAT_COLORS;
  const ear = opts.anim ? ' class="bz-ear-r"' : '';
  const eyes = opts.anim ? ' class="bz-eyes"' : '';
  return (
    `<path d="M-60 -20Q-70 -84 -50 -86Q-34 -78 -12 -54Z" fill="${k.fur}"/><path d="M-50 -34Q-56 -70 -46 -72Q-34 -64 -24 -54Z" fill="${k.inner}"/>` +
    `<g${ear}><path d="M60 -20Q70 -84 50 -86Q34 -78 12 -54Z" fill="${k.fur}"/><path d="M50 -34Q56 -70 46 -72Q34 -64 24 -54Z" fill="${k.inner}"/></g>` +
    `<path d="M-74 8C-76 -40 -40 -62 0 -62C40 -62 76 -40 74 8C72 44 38 58 0 58C-38 58 -72 44 -74 8Z" fill="${k.fur}"/>` +
    `<path d="M-14 -58l5 17M0 -61v19M14 -58l-5 17" stroke="${k.dark}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M-74 2q12 2 18 -4M-74 18q12 0 18 -6M74 2q-12 2 -18 -4M74 18q-12 0 -18 -6" fill="none" stroke="${k.dark}" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>` +
    `<ellipse cx="0" cy="30" rx="30" ry="21" fill="${k.white}"/>` +
    `<ellipse cx="-46" cy="26" rx="12" ry="7" fill="${k.blush}" opacity=".45"/><ellipse cx="46" cy="26" rx="12" ry="7" fill="${k.blush}" opacity=".45"/>` +
    `<g${eyes}>` +
    `<ellipse cx="-27" cy="4" rx="14" ry="16" fill="${k.eye}"/><ellipse cx="27" cy="4" rx="14" ry="16" fill="${k.eye}"/>` +
    `<circle cx="-22" cy="-3" r="5.5" fill="#fff"/><circle cx="32" cy="-3" r="5.5" fill="#fff"/>` +
    `<circle cx="-31" cy="11" r="2.4" fill="#fff" opacity=".85"/><circle cx="23" cy="11" r="2.4" fill="#fff" opacity=".85"/>` +
    `</g>` +
    `<path d="M-6 20Q0 17 6 20Q3 26 0 26Q-3 26 -6 20Z" fill="${k.nose}"/>` +
    `<path d="M0 26v3M0 29q-6 6 -11 1M0 29q6 6 11 1" fill="none" stroke="#5A3A2A" stroke-width="2.2" stroke-linecap="round"/>` +
    (opts.whiskers === false
      ? ''
      : `<path d="M-32 26h-32M-32 32l-28 7M32 26h32M32 32l28 7" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>`)
  );
}
