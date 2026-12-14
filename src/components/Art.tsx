// Dekoratif çizimler (yer tutucu kedi silüetleri, İstanbul silueti).
import { CAT_VIEWBOX, catShape } from '../lib/logo';
import { SKYLINE_LAND, SKYLINE_STROKES, SKYLINE_VIEWBOX, SKYLINE_WATER } from '../lib/skyline';

/** Oturan sokak kedisi silüeti (logodaki kediyle aynı çizim). bg: arka bacak çizgisi için zemin rengi. */
export function CatSilhouette({ size = 120, body = '#A39A88', bg = '#F7F3EA' }: { size?: number; body?: string; bg?: string; eyes?: string }) {
  return (
    <svg
      width={size}
      height={size * 1.2}
      viewBox={CAT_VIEWBOX}
      aria-hidden="true"
      // statik, kendi ürettiğimiz SVG içeriği
      dangerouslySetInnerHTML={{ __html: catShape(body, bg) }}
    />
  );
}

/** Masaüstünde uygulama çerçevesinin arkasında duran İstanbul silueti. */
export function Skyline() {
  return (
    <svg className="skyline" viewBox={SKYLINE_VIEWBOX} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path fill="#E4E0D3" d={SKYLINE_LAND} />
      <path fill="#DCD8CA" d={SKYLINE_WATER} />
      <path fill="none" stroke="#CEC8B8" strokeWidth="1.4" strokeLinecap="round" d={SKYLINE_STROKES} />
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

export function PawIcon({ size = 40, color = '#3F4B2E' }: { size?: number; color?: string }) {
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
