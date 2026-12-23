// Koleksiyonluk kedi kartları, "ebru minyatür" dili: her kartın kenarı o kediye özgü bir ebru deseni
// (kedinin kimliğinden tohumlanır, iki kart aynı olmaz), içinde krem bir albüm sayfası, fotoğraf kemerli
// bir pencerede. Nadirlik ebrunun renklerini ve yaldızını belirler (src/lib/cardRarity.ts).
import { type ReactNode, useCallback, useId, useMemo, useRef } from 'react';
import { type TKey, useT } from '../i18n';
import { districtFor } from '../data/istanbulDistricts';
import { normalizeArea } from '../lib/tasks';
import { fmtCardNo, type Rarity, rarityRank } from '../lib/cardRarity';
import { BOND_KEYS } from '../lib/levels';
import { CatSilhouette } from './Art';
import './catcards.css';

/** Nadirliğe göre ebru boyaları (bant sırası) ve yaldız tozu. */
const EBRU: Record<Rarity | 'back', { colors: string[]; fleck?: string }> = {
  common: { colors: ['#cfc4b2', '#efe6d6', '#a9a08f', '#e2d8c6', '#bdb29f', '#f4ede0', '#968c7b'] },
  uncommon: { colors: ['#7a2e3a', '#efe2cc', '#b9664f', '#f6ecdc', '#8f4a3c', '#e9d7a6', '#5c2430'] },
  rare: { colors: ['#26304a', '#dfe5f0', '#3f5f9a', '#f4ead6', '#8a9bbd', '#1f2840', '#c9d3e6'], fleck: '0 0 0 0 .86  0 0 0 0 .88  0 0 0 0 .92' },
  legendary: { colors: ['#26304a', '#7a2e3a', '#e9d7a6', '#3f5f9a', '#f4ead6', '#7a2e3a', '#1f2840', '#c9a24c'], fleck: '0 0 0 0 .82  0 0 0 0 .64  0 0 0 0 .26' },
  back: { colors: ['#26304a', '#34406a', '#1f2840', '#c9a24c', '#26304a', '#3b4a78', '#e9d7a6'] },
};

/** Kimlikten sayı: aynı kedinin ebrusu her açılışta aynı. */
function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return Math.abs(h);
}

/** Kartın kenarındaki ebru: renk bantları türbülansla bükülür, nadir kartlarda yaldız tozu serpilir. */
export function Ebru({ seedKey, kind }: { seedKey: string; kind: Rarity | 'back' }) {
  const uid = useId().replace(/:/g, '');
  const seed = hashSeed(seedKey);
  const { colors, fleck } = EBRU[kind];
  // bant sırası ve kalınlığı da kediye göre kayar
  const bands = useMemo(() => {
    const out: { c: string; h: number }[] = [];
    for (let i = 0; i < colors.length * 3; i++) out.push({ c: colors[(i + seed) % colors.length], h: 4 + ((seed >> (i % 16)) & 7) });
    return out;
  }, [colors, seed]);
  const total = bands.reduce((a, b) => a + b.h, 0);
  let y = 0;
  const freq = `${(0.006 + (seed % 5) * 0.001).toFixed(3)} ${(0.016 + (seed % 7) * 0.002).toFixed(3)}`;
  return (
    <svg className="eb-ebru" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id={`p${uid}`} width="300" height={total} patternUnits="userSpaceOnUse" patternTransform={`rotate(${(seed % 40) - 20})`}>
          {bands.map((b, i) => {
            const r = <rect key={i} x="0" y={y} width="300" height={b.h} fill={b.c} />;
            y += b.h;
            return r;
          })}
        </pattern>
        <filter id={`f${uid}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="turbulence" baseFrequency={freq} numOctaves="2" seed={seed % 997} result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="80" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.012" numOctaves="2" seed={(seed >> 5) % 997} result="c" />
          <feDisplacementMap in="d" in2="c" scale="26" xChannelSelector="G" yChannelSelector="R" />
        </filter>
        {fleck && (
          <filter id={`g${uid}`}>
            <feTurbulence type="fractalNoise" baseFrequency=".85" seed={(seed >> 3) % 997} />
            <feColorMatrix values={`${fleck}  0 0 0 9 -7.7`} />
          </filter>
        )}
      </defs>
      <rect x="-80" y="-80" width="460" height="580" fill={`url(#p${uid})`} filter={`url(#f${uid})`} />
      {fleck && <rect className="eb-fleck" width="300" height="420" filter={`url(#g${uid})`} />}
    </svg>
  );
}

/** Kemerli pencerenin çift yaldız çizgisi (fotoğrafın maskesi CSS'te aynı biçimden). */
function ArchLine() {
  return (
    <svg className="eb-archline" viewBox="-4 -4 108 141" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-2.5 135.5V38C-2.5 12 30 8.5 50 -3C70 8.5 102.5 12 102.5 38V135.5Z" vectorEffect="non-scaling-stroke" />
      <path d="M0 133V40C0 14 27.5 10 50 0C72.5 10 100 14 100 40V133Z" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Kartın köşesindeki nadirlik taşları: dolu taş sayısı nadirliği söyler. */
export function RarityGems({ rarity }: { rarity: Rarity }) {
  const n = rarityRank(rarity);
  return (
    <span className="kc-gems" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={i <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

/** "İlk baskı" mührü: kediyi ilk keşfeden sensen. */
export function FirstSeal({ big = false, label }: { big?: boolean; label: string }) {
  return (
    <span className={`kc-seal ${big ? 'big' : ''}`} title={label}>
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <path id={big ? 'kcSealArcB' : 'kcSealArc'} d="M30 30m-21 0a21 21 0 1 1 42 0a21 21 0 1 1 -42 0" />
        </defs>
        <circle cx="30" cy="30" r="28" className="kc-seal-rim" />
        <circle cx="30" cy="30" r="15.5" className="kc-seal-core" />
        {big && (
          <text className="kc-seal-ring">
            <textPath href="#kcSealArcB" startOffset="0">{`${label.toLocaleUpperCase('tr')} · ${label.toLocaleUpperCase('tr')} · `}</textPath>
          </text>
        )}
        <path className="kc-seal-star" d="M30 21.5l2.5 5.6 6.1.6-4.6 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6-4.6-4.1 6.1-.6z" />
      </svg>
    </span>
  );
}

/** Semt satırı: kedinin semti ve bulunduğu ilçe ("Moda · Kadıköy"); ikisi aynıysa tek ad. */
export function placeLine(area: string, lat: number, lng: number): { area: string; district: string; text: string } {
  const district = districtFor({ lat, lng }).name;
  const same = !area || normalizeArea(area) === normalizeArea(district);
  return { area, district, text: same ? district : `${area} · ${district}` };
}

/** Bağ kalpleri (6 seviye). */
function Hearts({ level }: { level: number }) {
  return (
    <span className="kc-hearts" aria-hidden="true">
      {BOND_KEYS.map((k, i) => (
        <svg key={k} viewBox="0 0 24 24" className={i < level ? 'on' : ''}>
          <path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z" />
        </svg>
      ))}
    </span>
  );
}

/**
 * Kartı imlece/parmağa göre hafifçe eğer, ışığı ve holografik yüzeyi kaydırır.
 * Değerler CSS değişkeni olarak yazılır (React yeniden çizmez). `off` iken (ör. süs yerleştirirken) kapalıdır.
 */
export function useCardTilt(off = false) {
  const ref = useRef<HTMLElement | null>(null);
  const frame = useRef(0);
  const reset = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.classList.remove('kc-live');
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
  }, []);
  const move = useCallback(
    (e: React.PointerEvent) => {
      const el = ref.current;
      if (!el || off) return;
      const r = el.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        el.classList.add('kc-live');
        el.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
        el.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
        el.style.setProperty('--mx', `${x * 100}%`);
        el.style.setProperty('--my', `${y * 100}%`);
      });
    },
    [off],
  );
  return { ref, onPointerMove: move, onPointerLeave: reset, onPointerCancel: reset };
}

type SmallProps = {
  id: string;
  href: string;
  no: number;
  name: string;
  area: string;
  lat: number;
  lng: number;
  photoUrl: string;
  loading: boolean;
  bond: number;
  rarity: Rarity;
  first: boolean;
  overlay?: ReactNode;
};

/** Koleksiyon ızgarasındaki kart. */
export function CollectCard({ id, href, no, name, area, lat, lng, photoUrl, loading, bond, rarity, first, overlay }: SmallProps) {
  const t = useT();
  const place = placeLine(area, lat, lng);
  const rar = t(`kc.rarity.${rarity}` as TKey);
  return (
    <a className={`eb eb-${rarity}`} href={href} aria-label={`${name}, ${rar}, ${t('kc.no', { n: fmtCardNo(no) })}`}>
      <Ebru seedKey={id} kind={rarity} />
      <span className="eb-page">
        <span className="eb-top">
          <span>{t('kc.no', { n: fmtCardNo(no) })}</span>
          <RarityGems rarity={rarity} />
        </span>
        <span className="eb-arch">
          <span className={`eb-photo ${loading ? 'skeleton' : ''}`} style={photoUrl ? { backgroundImage: `url(${photoUrl})` } : undefined}>
            {!photoUrl && !loading && <CatSilhouette size={30} />}
            {overlay}
            <span className="kc-holo" aria-hidden="true" />
          </span>
          <ArchLine />
          {first && <FirstSeal label={t('kc.firstEdition')} />}
        </span>
        <span className="eb-rule" aria-hidden="true" />
        <span className="eb-name">{name}</span>
        <span className="eb-place">{place.text}</span>
        <span className="eb-foot">
          <Hearts level={bond} />
          <span className="eb-rar">{rar}</span>
        </span>
      </span>
    </a>
  );
}

/** Henüz tanışılmamış kedi: kartın arkası (lacivert-altın ebru, ortada kedili madalyon). */
export function CardBack({ id, hint }: { id: string; hint: string }) {
  const t = useT();
  return (
    <div className="eb eb-backside" aria-label={t('kc.back')}>
      <Ebru seedKey={`back${id}`} kind="back" />
      <span className="eb-medal">
        <span className="eb-medal-ring" aria-hidden="true">
          <CatSilhouette size={30} body="#E9D7A6" bg="#26304A" />
        </span>
        <span className="eb-medal-q" aria-hidden="true">?</span>
        <span className="eb-medal-hint">{hint}</span>
      </span>
    </div>
  );
}

type BigProps = {
  id: string;
  no: number;
  name: string;
  area: string;
  lat: number;
  lng: number;
  photo: ReactNode; // fotoğraf penceresi içeriği (süs düzenleyici vb.)
  photoUrl: string;
  loading: boolean;
  placing: boolean;
  bond: number;
  bondLabel: string;
  coatLabel: string;
  rarity: Rarity;
  first: boolean;
  verified: boolean;
  quote: string;
  stats: { seen: number; days: number; people: number };
  discoverer: string;
  since: string;
  progress: { frac: number; text: string };
  theme: string;
  ariaLabel: string;
};

/** Kedi sayfasındaki büyük koleksiyon kartı. */
export function CatCardBig(p: BigProps) {
  const t = useT();
  const tilt = useCardTilt(p.placing);
  const place = placeLine(p.area, p.lat, p.lng);
  const year = p.since ? p.since.slice(-4) : '';
  return (
    <article
      ref={tilt.ref as React.Ref<HTMLElement>}
      className={`eb eb-big eb-${p.rarity} ct-${p.theme}`}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onPointerCancel={tilt.onPointerCancel}
    >
      <div className="eb-tilt">
        <Ebru seedKey={p.id} kind={p.rarity} />
        <div className="eb-page">
          <div className="eb-top">
            <span>{t('kc.no', { n: fmtCardNo(p.no) })}</span>
            <span className="eb-top-r">
              {t(`kc.rarity.${p.rarity}` as TKey)}
              <RarityGems rarity={p.rarity} />
            </span>
          </div>
          <div className="eb-arch">
            <div className={`eb-photo ${p.placing ? 'placing' : ''} ${p.loading ? 'skeleton' : ''}`} style={p.photoUrl ? { backgroundImage: `url(${p.photoUrl})` } : undefined} role="img" aria-label={p.ariaLabel}>
              {p.photo}
              <span className="kc-holo" aria-hidden="true" />
            </div>
            <ArchLine />
            {p.first && <FirstSeal big label={t('kc.firstEdition')} />}
          </div>
          <span className="eb-rule" aria-hidden="true" />
          <div className="eb-name">{p.name}</div>
          <div className="eb-place">
            {place.text} · İstanbul
          </div>
          <div className="eb-tags">
            {p.coatLabel && <span>{p.coatLabel}</span>}
            <span className={p.verified ? 'ok' : ''}>{p.verified ? `✓ ${t('card.verified')}` : t('card.preliminary')}</span>
          </div>
          <p className="eb-quote">“{p.quote}”</p>
          <dl className="eb-stats">
            <div>
              <dt>{t('kc.stat.seen')}</dt>
              <dd>{p.stats.seen}</dd>
            </div>
            <div>
              <dt>{t('kc.stat.days')}</dt>
              <dd>{p.stats.days}</dd>
            </div>
            <div>
              <dt>{t('kc.stat.bond')}</dt>
              <dd>
                {p.bond}
                <small>/6</small>
              </dd>
            </div>
            <div>
              <dt>{t('kc.stat.people')}</dt>
              <dd>{p.stats.people}</dd>
            </div>
          </dl>
          <div className="eb-progress">
            <Hearts level={p.bond} />
            <div className="eb-bar" role="progressbar" aria-label={p.bondLabel || t('kc.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.progress.frac * 100)}>
              <div style={{ width: `${Math.max(4, p.progress.frac * 100)}%` }} />
            </div>
            <span className="eb-next">
              {p.bondLabel && <strong>{p.bondLabel}</strong>}
              {p.bondLabel && ' · '}
              {p.progress.text}
            </span>
          </div>
          <footer className="eb-cardfoot">
            <span>
              {t('kc.discoverer')} <strong>{p.discoverer}</strong>
            </span>
            <span className="eb-series">
              Keddy · {t('kc.series')}
              {year && ` · ${year}`}
            </span>
          </footer>
        </div>
      </div>
    </article>
  );
}
