// Koleksiyonluk kedi kartları: küçük koleksiyon kartı, büyük kedi kartı ve henüz tanışılmamış kedinin kart arkası.
// Nadirlik bağdan gelir (src/lib/cardRarity.ts). Çerçeve yaldızı, kabartma desen ve holografik yüzey CSS'tedir (catcards.css).
import { type ReactNode, useCallback, useRef } from 'react';
import { type TKey, useT } from '../i18n';
import { districtFor } from '../data/istanbulDistricts';
import { normalizeArea } from '../lib/tasks';
import { fmtCardNo, type Rarity, rarityRank } from '../lib/cardRarity';
import { BOND_KEYS } from '../lib/levels';
import { CatSilhouette } from './Art';
import './catcards.css';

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

function PinGlyph() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </svg>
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
export function CollectCard({ href, no, name, area, lat, lng, photoUrl, loading, bond, rarity, first, overlay }: SmallProps) {
  const t = useT();
  const place = placeLine(area, lat, lng);
  const rar = t(`kc.rarity.${rarity}` as TKey);
  return (
    <a className={`kc kc-${rarity}`} href={href} aria-label={`${name}, ${rar}, ${t('kc.no', { n: fmtCardNo(no) })}`}>
      <span className="kc-frame">
        <span className="kc-body">
          <span className="kc-top">
            <span className="kc-no">{t('kc.no', { n: fmtCardNo(no) })}</span>
            <RarityGems rarity={rarity} />
          </span>
          <span className={`kc-photo ${loading ? 'skeleton' : ''}`} style={photoUrl ? { backgroundImage: `url(${photoUrl})` } : undefined}>
            {!photoUrl && !loading && <CatSilhouette size={30} />}
            {overlay}
            <span className="kc-holo" aria-hidden="true" />
            {first && <FirstSeal label={t('kc.firstEdition')} />}
          </span>
          <span className="kc-name">{name}</span>
          <span className="kc-place">
            <PinGlyph />
            <span>{place.text}</span>
          </span>
          <span className="kc-foot">
            <Hearts level={bond} />
            <span className="kc-rar">{rar}</span>
          </span>
        </span>
      </span>
    </a>
  );
}

/** Henüz tanışılmamış kedi: kartın arkası. */
export function CardBack({ hint }: { hint: string }) {
  const t = useT();
  return (
    <div className="kc kc-backside" aria-label={t('kc.back')}>
      <span className="kc-frame">
        <span className="kc-body">
          <span className="kc-back-ring" aria-hidden="true">
            <CatSilhouette size={30} body="#E9D7A6" bg="#26304A" />
          </span>
          <span className="kc-back-q" aria-hidden="true">?</span>
          <span className="kc-back-hint">{hint}</span>
        </span>
      </span>
    </div>
  );
}

type BigProps = {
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
      className={`kc kcb kc-${p.rarity} ct-${p.theme}`}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onPointerCancel={tilt.onPointerCancel}
    >
      <div className="kc-frame">
        <div className="kc-body">
          <header className="kcb-head">
            <div className="kcb-title">
              <span className="kcb-name">{p.name}</span>
              <span className="kcb-type">
                {[t(`kc.rarity.${p.rarity}` as TKey), p.coatLabel].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div className="kcb-no">
              <span>{t('kc.no', { n: fmtCardNo(p.no) })}</span>
              <RarityGems rarity={p.rarity} />
            </div>
          </header>

          <div className={`kc-photo kcb-photo ${p.placing ? 'placing' : ''} ${p.loading ? 'skeleton' : ''}`} style={p.photoUrl ? { backgroundImage: `url(${p.photoUrl})` } : undefined} role="img" aria-label={p.ariaLabel}>
            {p.photo}
            <span className="kc-holo" aria-hidden="true" />
            <span className={`kcb-status ${p.verified ? 'ok' : ''}`}>{p.verified ? t('card.verified') : t('card.preliminary')}</span>
            {p.first && <FirstSeal big label={t('kc.firstEdition')} />}
          </div>

          <div className="kcb-place">
            <PinGlyph />
            <span>{place.text}</span>
            <span className="kcb-place-city">İstanbul</span>
          </div>

          <dl className="kcb-stats">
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

          <p className="kcb-quote">“{p.quote}”</p>

          <div className="kcb-progress">
            <Hearts level={p.bond} />
            <div className="kcb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.progress.frac * 100)}>
              <div style={{ width: `${Math.max(4, p.progress.frac * 100)}%` }} />
            </div>
            <span className="kcb-next">
              {p.bondLabel && <strong>{p.bondLabel}</strong>}
              {p.bondLabel && ' · '}
              {p.progress.text}
            </span>
          </div>

          <footer className="kcb-foot">
            <span>
              {t('kc.discoverer')} <strong>{p.discoverer}</strong>
            </span>
            <span className="kcb-series">
              Keddy · {t('kc.series')}
              {year && ` · ${year}`}
            </span>
          </footer>
        </div>
      </div>
    </article>
  );
}
