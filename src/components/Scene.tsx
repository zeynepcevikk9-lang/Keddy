import { SKYLINE_LAND, SKYLINE_VIEWBOX, SKYLINE_WATER } from '../lib/skyline';

/**
 * Semt/rota kartlarının fotoğrafsız hali: düz, iki tonlu İstanbul kartpostalı.
 * Üstte semt tonu, altta gün batımı (mercan → altın), önde tek renk silüet; altta İznik çini şeridi.
 * Gerçek fotoğraf varsa kart onu gösterir, bu yalnızca zemin olarak kalır.
 */
export function Scene({ tint, className, label }: { variant?: 'dusk'; tint?: string; className?: string; label?: string; seed?: number; tower?: boolean }) {
  return (
    <div
      className={`scene ${className ?? ''}`}
      style={tint ? { ['--hue' as string]: tint } : undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="scene-sun" />
      <svg className="scene-city" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* uzakta, soluk: yamaç evleri ve Boğaz Köprüsü */}
        <svg x="70" y="112" width="330" height="62" viewBox={SKYLINE_VIEWBOX} preserveAspectRatio="none" className="far">
          <path d={SKYLINE_LAND} />
        </svg>
        <rect className="water" x="0" y="172" width="400" height="28" />
        {/* yakında: Galata Kulesi ve evler */}
        <svg x="-6" y="52" width="150" height="122" viewBox="0 0 175 140">
          <path d={SKYLINE_LAND} />
        </svg>
        {/* Kız Kulesi ve vapur */}
        <svg x="318" y="140" width="64" height="46" viewBox="572 88 64 46">
          <path d={SKYLINE_WATER} />
        </svg>
        <svg x="196" y="166" width="66" height="28" viewBox="296 104 62 30">
          <path d={SKYLINE_WATER} />
        </svg>
      </svg>
    </div>
  );
}

/** Kartpostal pul damgası: dairesel "İSTANBUL" damgası ve dalgalı iptal çizgileri. */
export function Postmark({ className }: { className?: string }) {
  return (
    <svg className={`postmark ${className ?? ''}`} viewBox="0 0 150 80" aria-hidden="true">
      <defs>
        <path id="pm-arc" d="M48 40m-27 0a27 27 0 1 1 54 0a27 27 0 1 1-54 0" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="48" cy="40" r="34" strokeWidth="2" />
        <circle cx="48" cy="40" r="20" strokeWidth="1.2" />
        <path d="M84 24q8-6 16 0t16 0 16 0 16 0M84 34q8-6 16 0t16 0 16 0 16 0M84 44q8-6 16 0t16 0 16 0 16 0M84 54q8-6 16 0t16 0 16 0 16 0" strokeWidth="2" />
      </g>
      <text fontSize="8.4" fontWeight="700" letterSpacing="2.2" fill="currentColor">
        <textPath href="#pm-arc">İSTANBUL • KEDDY • 2026 •</textPath>
      </text>
      <text x="48" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
        34
      </text>
    </svg>
  );
}

/**
 * Sayfa başı: İstanbul kartpostalı. Pastel gün batımı, Galata, köprü, Kız Kulesi ve vapur silüeti;
 * üstünde sayfa başlığı, köşede pul damgası, altta çini şeridi.
 */
export function PageHero({ title, kicker, tint }: { title: string; kicker?: string; seed?: number; tint?: string }) {
  return (
    <section className="page-hero postcard-hero">
      <Scene tint={tint ?? '#7f9fe6'} className="scene-pastel" />
      <div className="ph-text">
        {kicker && <span className="kicker kicker-light">{kicker}</span>}
        <h1 className="display">{title}</h1>
      </div>
      <Postmark className="ph-postmark" />
      <span className="cini-strip ph-strip" aria-hidden="true" />
    </section>
  );
}
