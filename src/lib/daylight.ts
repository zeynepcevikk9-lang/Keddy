// Haritanın ışığı: İstanbul'da güneşin yüksekliğine göre hafif bir ton.
// Gündüz harita olduğu gibi; gün batımına yakın sıcak, gece hafif lacivert. Yazılar hiç koyulaşmaz.

const RAD = Math.PI / 180;
const LAT = 41.02;
const LNG = 28.98;

/** Güneşin İstanbul'daki yüksekliği (derece). Yaklaşık formül; hata 1 derecenin altında. */
export function sunAltitude(d: Date): number {
  const n = d.getTime() / 86400_000 + 2440587.5 - 2451545.0; // J2000'den beri gün
  const g = (357.529 + 0.98560028 * n) * RAD;
  const lambda = (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda));
  const sidereal = ((18.697374558 + 24.06570982441908 * n) * 15 + LNG) * RAD;
  const ha = sidereal - ra;
  return Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(ha)) / RAD;
}

export type MapLight = { color: string; opacity: number };

// Altın rengi mavi suyu yeşile çeviriyordu; kiremit suyu morumsu bir akşam rengine çeker.
const DUSK = [191, 90, 72];
const NAVY = [38, 48, 74];
/** [güneş yüksekliği, renk, opaklık]; aradaki değerler yumuşak geçer. */
const STOPS: [number, number[], number][] = [
  [12, DUSK, 0],
  [2, DUSK, 0.1],
  [-5, NAVY, 0.1],
  [-12, NAVY, 0.2],
];

export function mapLight(d: Date): MapLight {
  const alt = sunAltitude(d);
  const at = (c: number[], o: number) => ({ color: `rgb(${c.map(Math.round).join(',')})`, opacity: +o.toFixed(3) });
  if (alt >= STOPS[0][0]) return at(STOPS[0][1], STOPS[0][2]);
  for (let i = 1; i < STOPS.length; i++) {
    const [a1, c1, o1] = STOPS[i];
    if (alt < a1) continue;
    const [a0, c0, o0] = STOPS[i - 1];
    const f = (a0 - alt) / (a0 - a1);
    return at(c0.map((v, k) => v + (c1[k] - v) * f), o0 + (o1 - o0) * f);
  }
  const last = STOPS[STOPS.length - 1];
  return at(last[1], last[2]);
}
