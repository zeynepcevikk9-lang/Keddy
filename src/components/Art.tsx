// Dekoratif çizimler (yer tutucu kedi silüetleri, İstanbul silueti).
import { SKYLINE_LAND, SKYLINE_STROKES, SKYLINE_VIEWBOX, SKYLINE_WATER } from '../lib/skyline';

export function CatSilhouette({ size = 120, eyes = '#FFFFFF', body = '#7FA3CC' }: { size?: number; eyes?: string; body?: string }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" aria-hidden="true">
      <path d="M74 100 C98 104 100 76 88 66" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="50" cy="88" rx="28" ry="30" fill={body} />
      <polygon points="32,32 33,6 50,22" fill={body} />
      <polygon points="68,32 67,6 50,22" fill={body} />
      <circle cx="50" cy="42" r="22" fill={body} />
      <ellipse className="eye" cx="42" cy="42" rx="4.2" ry="3.6" fill={eyes} />
      <ellipse className="eye" cx="58" cy="42" rx="4.2" ry="3.6" fill={eyes} />
      <rect x="41.3" y="38.8" width="1.5" height="6.4" rx=".7" fill={body} />
      <rect x="57.3" y="38.8" width="1.5" height="6.4" rx=".7" fill={body} />
    </svg>
  );
}

/** Masaüstünde uygulama çerçevesinin arkasında duran İstanbul silueti. */
export function Skyline() {
  return (
    <svg className="skyline" viewBox={SKYLINE_VIEWBOX} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path fill="#DCE5EB" d={SKYLINE_LAND} />
      <path fill="#CFDCE6" d={SKYLINE_WATER} />
      <path fill="none" stroke="#C3D2DE" strokeWidth="1.4" strokeLinecap="round" d={SKYLINE_STROKES} />
    </svg>
  );
}

/** Yeni kart ekranının üstündeki hafif İznik yıldız deseni. */
export function IznikBand() {
  return <div className="iznik-band" aria-hidden="true" />;
}

/** Ekran altlarındaki küçük İstanbul silueti: Galata, Ayasofya, Sultanahmet, Kız Kulesi, vapur. */
export function SkylineLine() {
  return (
    <svg className="skyline-line" viewBox={SKYLINE_VIEWBOX} aria-hidden="true">
      <path fill="currentColor" d={SKYLINE_LAND} />
      <path fill="currentColor" opacity=".7" d={SKYLINE_WATER} />
      <path fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".6" d={SKYLINE_STROKES} />
    </svg>
  );
}

export function PawIcon({ size = 40, color = '#2F5D9E' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flex: 'none' }}>
      <ellipse cx="20" cy="27" rx="9" ry="7.5" fill={color} />
      <ellipse cx="9.5" cy="17" rx="3.6" ry="4.6" fill={color} />
      <ellipse cx="16" cy="10.5" rx="3.6" ry="4.8" fill={color} />
      <ellipse cx="24" cy="10.5" rx="3.6" ry="4.8" fill={color} />
      <ellipse cx="30.5" cy="17" rx="3.6" ry="4.6" fill={color} />
    </svg>
  );
}
