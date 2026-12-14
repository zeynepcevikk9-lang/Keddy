import { useId } from 'react';
import { SKYLINE_LAND, SKYLINE_STROKES, SKYLINE_WATER } from '../lib/skyline';

type Variant = 'dusk' | 'day' | 'dawn';

const SKIES: Record<Variant, { stops: string[]; sun: string; land: string; far: string; water: [string, string]; glint: string }> = {
  dusk: { stops: ['#123C82', '#4C6CB8', '#EAA24A', '#FCD77E'], sun: '#FFE9A8', land: '#1C1830', far: '#6F6FA8', water: ['#14708A', '#0B2F55'], glint: '#FFD77A' },
  day: { stops: ['#5E93AE', '#9DC2CC', '#DCE7E1', '#F4EBD6'], sun: '#FFF6DE', land: '#30414F', far: '#8EAAB5', water: ['#4E7E93', '#2D566B'], glint: '#FFFFFF' },
  dawn: { stops: ['#7D8FA6', '#BCB6B5', '#E9CF9F', '#F8E8C4'], sun: '#FFF0C8', land: '#3B3436', far: '#A59C9E', water: ['#6E8497', '#43586B'], glint: '#FFF3D2' },
};

/**
 * Sinematik İstanbul sahnesi: gün batımı göğü, uzak ve yakın siluet, Boğaz'da güneş yansıması.
 * `tint` verilirse göğün üst tonu o renge çekilir (semt kartları için).
 */
export function Scene({ variant = 'dusk', tint, className, label, seed = 0 }: { variant?: Variant; tint?: string; className?: string; label?: string; seed?: number }) {
  const id = useId().replace(/:/g, '');
  const s = SKIES[variant];
  const top = tint ?? s.stops[0];
  // seed: her semt kartında siluet ve güneş başka yerde dursun
  const off = (seed * 211) % 640;
  const sunX = 120 + ((seed * 173 + 440) % 420);
  return (
    <svg
      className={`scene ${className ?? ''}`}
      viewBox="0 0 640 300"
      preserveAspectRatio="xMidYMax slice"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset=".45" stopColor={s.stops[1]} />
          <stop offset=".78" stopColor={s.stops[2]} />
          <stop offset="1" stopColor={s.stops[3]} />
        </linearGradient>
        <radialGradient id={`glow${id}`} cx={sunX} cy="200" r="200" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={s.sun} stopOpacity=".85" />
          <stop offset=".35" stopColor={s.sun} stopOpacity=".25" />
          <stop offset="1" stopColor={s.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sea${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.water[0]} />
          <stop offset="1" stopColor={s.water[1]} />
        </linearGradient>
      </defs>
      <rect width="640" height="300" fill={`url(#sky${id})`} />
      <rect width="640" height="300" fill={`url(#glow${id})`} />
      <circle className="scene-sun" cx={sunX} cy="200" r="22" fill={s.sun} style={{ transformOrigin: `${sunX}px 200px` }} />
      {/* uzak kıyı: aynı siluet, aynalanmış ve soluk */}
      <g transform="translate(700 108) scale(-1.1 1)" opacity=".5">
        <path d={SKYLINE_LAND} fill={s.far} />
      </g>
      {[off, off - 640].map((x) => (
        <g key={x} transform={`translate(${x} 118)`}>
          <path d={SKYLINE_LAND} fill={s.land} />
          <path d={SKYLINE_WATER} fill={s.land} />
        </g>
      ))}
      <rect y="245" width="640" height="55" fill={`url(#sea${id})`} />
      <g stroke={s.glint} strokeLinecap="round" className="scene-glint" transform={`translate(${sunX - 470} 0)`}>
        <path d="M444 252h52M452 259h36M440 266h60M458 273h24M448 281h44M462 290h16" strokeWidth="2" opacity=".75" />
        <path d="M60 258h40M150 268h70M300 262h50M560 270h40M220 286h60" strokeWidth="1.2" opacity=".22" />
      </g>
      {/* vapur: beyaz gövde, iki kat, siyah bacada beyaz bant; arkasında köpük izi */}
      <g className="scene-ferry" transform={`translate(${380 + ((seed * 53) % 150)} 0)`}>
        <path d="M-56 266h-40M-40 272h-70M-30 278h-36" stroke="#FFFFFF" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M0 262H96L88 273H8Z" fill="#F7F4EC" />
        <path d="M0 262H96L95 264H1Z" fill="#B23A3A" />
        <rect x="12" y="253" width="70" height="9" rx="1.5" fill="#FFFFFF" />
        <rect x="20" y="246" width="52" height="7" rx="1.5" fill="#F1ECE1" />
        <g fill="#24324A">
          {[16, 24, 32, 40, 48, 56, 64, 72].map((x) => (
            <rect key={x} x={x} y="256" width="4" height="3" rx=".6" />
          ))}
        </g>
        <rect x="43" y="237" width="7" height="9" fill="#1C1830" />
        <rect x="43" y="240" width="7" height="2" fill="#FFFFFF" />
      </g>
      <g fill="none" stroke={s.land} strokeWidth="1.5" strokeLinecap="round" opacity=".75" className="scene-gulls">
        <path d="M90 70q5-5 10 0q5-5 10 0M250 44q4-4 8 0q4-4 8 0M330 92q3-3 6 0q3-3 6 0M60 120q3-3 6 0q3-3 6 0" />
      </g>
      <g transform="translate(0 -6)" fill="none" stroke={s.land} strokeWidth="1.6" strokeLinecap="round" opacity=".7" className="scene-gulls">
        <path d={SKYLINE_STROKES.split('M20 128')[0]} />
      </g>
    </svg>
  );
}

/** Sayfa başı: küçük sinematik İstanbul şeridi ve üzerinde başlık. */
export function PageHero({ title, kicker, seed = 0, tint }: { title: string; kicker?: string; seed?: number; tint?: string }) {
  return (
    <section className="page-hero">
      <Scene variant="dusk" seed={seed} tint={tint} />
      <div className="page-hero-text">
        {kicker && <span className="kicker kicker-light">{kicker}</span>}
        <h1 className="display-sm">{title}</h1>
      </div>
    </section>
  );
}
