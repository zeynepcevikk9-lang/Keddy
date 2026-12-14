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
        {/* uzakta, soluk: tarihi yarımada (camiler yalnızca küçük bir ayrıntı) */}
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

/** Sayfa başı: iOS tarzı büyük başlık, üstünde küçük üst yazı, altında ince çini şeridi. */
export function PageHero({ title, kicker }: { title: string; kicker?: string; seed?: number; tint?: string }) {
  return (
    <section className="page-hero">
      {kicker && <span className="kicker">{kicker}</span>}
      <h1 className="display">{title}</h1>
      <span className="cini-strip" aria-hidden="true" />
    </section>
  );
}
