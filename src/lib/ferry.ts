// Haritadaki küçük vapurlar: Boğaz'da ağır ağır gidip gelen süs. Gerçek sefer bilgisi değildir.
import L from 'leaflet';
import { istanbulHour } from './catClock';
import { isCalm } from './motion';
import './ferry.css';

type P = [number, number];
type Line = { path: P[]; crossS: number; dockS: number; offsetS: number };

/** Yalnızca su üstünden geçen yollar (iskeleden iskeleye). */
export const FERRY_LINES: Line[] = [
  // Eminönü – Kadıköy
  { path: [[41.0187, 28.9765], [41.0208, 28.9828], [41.019, 28.9905], [41.0085, 28.9985], [40.9975, 29.0045], [40.9928, 29.0125], [40.9926, 29.0205]], crossS: 300, dockS: 25, offsetS: 0 },
  // Beşiktaş – Üsküdar
  { path: [[41.0402, 29.0083], [41.035, 29.0125], [41.0285, 29.0125]], crossS: 150, dockS: 25, offsetS: 60 },
];

const M_LNG = Math.cos(41.02 * (Math.PI / 180));
const leg = (a: P, b: P) => Math.hypot(b[0] - a[0], (b[1] - a[1]) * M_LNG);

/** Verilen anda (saniye) vapurun yeri ve yönü (batıya mı gidiyor). İskelede bekler, kalkarken ve yanaşırken yavaşlar. */
export function ferryAt(line: Line, seconds: number): { lat: number; lng: number; west: boolean } {
  const half = line.crossS + line.dockS;
  const s = (((seconds + line.offsetS) % (2 * half)) + 2 * half) % (2 * half);
  const back = s >= half;
  const raw = Math.min(1, (s % half) / line.crossS);
  const eased = raw * raw * (3 - 2 * raw);
  const f = back ? 1 - eased : eased;
  const legs = line.path.slice(1).map((p, i) => leg(line.path[i], p));
  let left = f * legs.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
  const k = Math.min(1, left / legs[i]);
  const [a, b] = [line.path[i], line.path[i + 1]];
  const east = b[1] >= a[1];
  return { lat: a[0] + (b[0] - a[0]) * k, lng: a[1] + (b[1] - a[1]) * k, west: east === back };
}

/** Vapurlar sabah 6'dan gece 23'e kadar görünür. */
export const ferriesRunning = (d: Date) => {
  const h = istanbulHour(d);
  return h >= 6 && h < 23;
};

// Beyaz gövde, kahve su kesimi, kiremit baca: burnu sağa bakar.
const ART = `<svg viewBox="0 0 44 24" width="34" height="19" aria-hidden="true"><path d="M3 15h38l-4 6H7z" fill="#3A2B23"/><path d="M6 10h29l3 5H5z" fill="#fff" stroke="#3A2B23" stroke-width="1"/><path d="M11 6h19v4H11z" fill="#fff" stroke="#3A2B23" stroke-width="1"/><path d="M18 1h5v5h-5z" fill="#98402B" stroke="#3A2B23" stroke-width="1"/><path d="M10 12.5h23" stroke="#64727A" stroke-width="1.6" stroke-dasharray="2.4 1.8"/></svg>`;

const MIN_Z = 12;
const MAX_Z = 16;
const TICK_MS = 100;

/** Vapurları haritaya ekler; harita görünmüyorken ve uygun olmayan zumda durur. Temizleme fonksiyonu döner. */
export function addFerries(map: L.Map, shown: () => boolean = () => true): () => void {
  const pane = map.getPane('ferries') ?? map.createPane('ferries');
  pane.style.zIndex = '350'; // kedi işaretlerinin ve seçili alanın altında
  pane.style.pointerEvents = 'none';
  const still = isCalm();
  const boats = FERRY_LINES.map((line) => ({
    line,
    marker: L.marker(line.path[0], {
      pane: 'ferries',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'ferry-pin', html: ART, iconSize: [34, 19], iconAnchor: [17, 14] }),
    }),
  }));
  let zooming = false;
  const draw = () => {
    if (document.visibilityState === 'hidden' || zooming || !shown()) return;
    const z = map.getZoom();
    const on = z >= MIN_Z && z <= MAX_Z && ferriesRunning(new Date());
    for (const { line, marker } of boats) {
      if (!on) {
        marker.remove();
        continue;
      }
      if (!map.hasLayer(marker)) marker.addTo(map);
      const p = ferryAt(line, Date.now() / 1000);
      marker.setLatLng([p.lat, p.lng]);
      marker.getElement()?.classList.toggle('west', p.west);
    }
  };
  const zoomStart = () => {
    zooming = true;
  };
  const zoomEnd = () => {
    zooming = false;
    draw();
  };
  map.on('zoomstart', zoomStart);
  map.on('zoomend', zoomEnd);
  draw();
  const id = still ? 0 : window.setInterval(draw, TICK_MS);
  return () => {
    window.clearInterval(id);
    map.off('zoomstart', zoomStart);
    map.off('zoomend', zoomEnd);
    for (const { marker } of boats) marker.remove();
  };
}
