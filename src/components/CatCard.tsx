// Koleksiyonluk kedi kartları, "ebru minyatür" dili: her kartın kenarı o kediye özgü bir ebru deseni
// (kedinin kimliğinden tohumlanır, iki kart aynı olmaz), içinde krem bir albüm sayfası, fotoğraf kemerli
// bir pencerede. Nadirlik ebrunun renklerini ve yaldızını belirler (src/lib/cardRarity.ts).
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { type TKey, useT } from '../i18n';
import { districtFor } from '../data/istanbulDistricts';
import { normalizeArea } from '../lib/tasks';
import { fmtCardNo, type Rarity, rarityRank } from '../lib/cardRarity';
import { BOND_KEYS } from '../lib/levels';
import { type EbruJob, readyEbru, requestEbru } from '../lib/ebruImage';
import { CatSilhouette } from './Art';
import './catcards.css';

/** Nadirliğe göre ebru boyaları (bant sırası) ve yaldız tozu. */
const EBRU: Record<Rarity | 'back', { colors: string[]; fleck?: [number, number, number] }> = {
  common: { colors: ['#cfc4b2', '#efe6d6', '#a9a08f', '#e2d8c6', '#bdb29f', '#f4ede0', '#968c7b'] },
  uncommon: { colors: ['#7a2e3a', '#efe2cc', '#b9664f', '#f6ecdc', '#8f4a3c', '#e9d7a6', '#5c2430'] },
  rare: { colors: ['#3f4a50', '#dfe2e1', '#64727a', '#f4ead6', '#93a1ab', '#35261f', '#c3cacc'], fleck: [0.86, 0.88, 0.92] },
  legendary: { colors: ['#3a2b23', '#98402b', '#ecd9c4', '#64727a', '#f4ead6', '#7a3a2a', '#2a1e18', '#c98a6a'], fleck: [0.82, 0.64, 0.26] },
  back: { colors: ['#3a2b23', '#5a4234', '#2a1e18', '#98402b', '#3a2b23', '#6b4f3f', '#ecd9c4'] },
};

/** Kedinin tüy rengine göre uyumlu boya takımları. */
const COAT_INK: Record<string, string[]> = {
  tabby: ['#5b4632', '#e9d9bd', '#a98357', '#f4ead6', '#7d5f41', '#bb8a55', '#3a2c22'],
  ginger: ['#a8482f', '#f6e3c4', '#d98a3d', '#fbf0dc', '#c2643a', '#e9b968', '#6e2a24'],
  black: ['#1c2136', '#d2a044', '#2f3658', '#0f1322', '#4a4f78', '#e9d7a6', '#26304a'],
  blackWhite: ['#26304a', '#f4efe6', '#8f98b0', '#ffffff', '#3a4568', '#dfe3ec', '#bf5a48'],
  calico: ['#bf5a48', '#f7ecdc', '#2b2f45', '#e0a35a', '#fbf4e8', '#7a2e3a', '#d2a044'],
  grey: ['#4f6ba8', '#e7ecf5', '#8e9ab5', '#c9d3e6', '#3d5490', '#f3f5fa', '#a9c3da'],
  white: ['#cfd6e6', '#fffaf0', '#e3c9c0', '#ffffff', '#a9b6d3', '#f7efdc', '#d2a044'],
  tortie: ['#4a2622', '#d98a3d', '#2a1a1c', '#bf5a48', '#7a3b2a', '#f0d4a0', '#5c2430'],
  cream: ['#e6cfa6', '#fffaf0', '#d2a98a', '#f7efdc', '#c58f7e', '#ffffff', '#d2a044'],
};
const MEDAL: Record<string, string> = { tabby: '#3a2c22', ginger: '#6e2a24', black: '#0f1322', blackWhite: '#26304a', calico: '#7a2e3a', grey: '#3d5490', white: '#545d74', tortie: '#2a1a1c', cream: '#8a5a4a' };

/** Altın toz: kart dönerken saçılan küçük ışıklar. */
export function Dust({ n = 30, seedKey }: { n?: number; seedKey: string }) {
  const s = hashSeed(seedKey);
  return (
    <span className="mg-dust" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => (((s >> (i % 13)) + i * 7919 * (k + 1)) % 1000) / 1000;
        const a = (i / n) * 6.283 + r(1);
        const d = 0.55 + r(2) * 0.75;
        return <i key={i} style={{ ['--x' as string]: `${Math.cos(a) * d * 190}px`, ['--y' as string]: `${Math.sin(a) * d * 260 - 30}px`, ['--s' as string]: `${8 + r(3) * 16}px`, animationDelay: `calc(var(--d0, 0s) + ${(r(4) * 0.22).toFixed(2)}s)` }} />;
      })}
    </span>
  );
}

/** Kartın arkası; `ink` ise desen suya düşen boya damlalarından açılır. */
export function MagicCover({ id, coat, ink, big }: { id: string; coat?: string; ink?: boolean; big?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const medal = (coat && MEDAL[coat]) || '#3a2b23';
  const drops = [[0.5, 0.42, 0], [0.22, 0.2, 0.2], [0.8, 0.26, 0.3], [0.24, 0.74, 0.4], [0.78, 0.76, 0.48]];
  return (
    <span className={`mg-cover${ink ? ' ink' : ''}${big ? ' big' : ''}`} aria-hidden="true">
      <span className="mg-ebru" style={ink ? { clipPath: `url(#d${uid})` } : undefined}><Ebru seedKey={`b${id}`} kind="back" coat={coat} scale={big ? 1.5 : 1} /></span>
      {ink && (
        <>
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <clipPath id={`d${uid}`} clipPathUnits="objectBoundingBox">
              {drops.map(([x, y, d], i) => <circle key={i} className="mg-drop" cx={x} cy={y} r="0" style={{ animationDelay: `${d}s` }} />)}
            </clipPath>
          </svg>
          {drops.map(([x, y, d], i) => <b key={i} className="mg-ring" style={{ left: `${x * 100}%`, top: `${y * 100}%`, animationDelay: `${d}s` }} />)}
        </>
      )}
      <span className="mg-medal" style={{ background: medal }}><CatSilhouette size={big ? 64 : 26} body="#F4E3B4" bg={medal} /></span>
    </span>
  );
}

/** Kimlikten sayı: aynı kedinin ebrusu her açılışta aynı. */
function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return Math.abs(h);
}

type EbruKind = Rarity | 'back';

/** Kedinin deseni: renk sırası, bant kalınlığı, eğim ve kıvrım hep kimliğinden gelir. */
function ebruJob(seedKey: string, kind: EbruKind, coat: string | undefined, scale: number): EbruJob {
  const seed = hashSeed(seedKey);
  const { fleck } = EBRU[kind];
  const colors = (coat && COAT_INK[coat]) || EBRU[kind].colors;
  const bands = Array.from({ length: colors.length * 3 }, (_, i) => ({ c: colors[(i + seed) % colors.length], h: 4 + ((seed >> (i % 16)) & 7) }));
  return {
    key: `${seedKey}|${kind}|${coat ?? ''}|${scale}`,
    scale,
    rim: kind !== 'back', // kart arkası bütünüyle görünür
    spec: {
      bands,
      angle: (seed % 40) - 20,
      freq: [0.006 + (seed % 5) * 0.001, 0.016 + (seed % 7) * 0.002],
      seed: seed % 997,
      combSeed: (seed >> 5) % 997,
      fleck: fleck && { rgb: fleck, seed: (seed >> 3) % 997 },
    },
  };
}

/** Kart açılmadan önce desenini hazırlar (ör. haritada kedi seçilince). */
export function warmEbru(seedKey: string, kind: Rarity, coat?: string): () => void {
  return requestEbru(ebruJob(seedKey, kind, coat, 2), () => {});
}

/** Kartın kenarındaki ebru: renk bantları türbülansla bükülür, nadir kartlarda yaldız tozu serpilir. */
export function Ebru({ seedKey, kind, coat, scale = 2 }: { seedKey: string; kind: EbruKind; coat?: string; scale?: number }) {
  const job = useMemo(() => ebruJob(seedKey, kind, coat, scale), [seedKey, kind, coat, scale]);
  const [made, setMade] = useState({ key: '', url: '' });
  const url = made.key === job.key ? made.url : readyEbru(job.key) ?? '';
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (readyEbru(job.key)) return;
    let cancel = () => {};
    // Ekrana yaklaşmayan kartın deseni boyanmaz.
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        cancel = requestEbru(job, (u) => setMade({ key: job.key, url: u }));
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(ref.current!);
    return () => {
      io.disconnect();
      cancel();
    };
  }, [job]);
  const { bands } = job.spec;
  return (
    <span ref={ref} className="eb-ebru" style={{ background: `linear-gradient(160deg, ${bands[0].c}, ${bands[1].c}, ${bands[2].c})` }} aria-hidden="true">
      {url && <img src={url} alt="" draggable={false} />}
    </span>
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
  coat?: string;
  /** Koleksiyon açılışı: kart kapalı gelir, sırası gelince döner. */
  dealing?: boolean;
  order?: number;
};

/** Koleksiyon ızgarasındaki kart. */
export function CollectCard({ id, href, no, name, area, lat, lng, photoUrl, loading, bond, rarity, first, overlay, coat, dealing = false, order = 0 }: SmallProps) {
  const t = useT();
  const place = placeLine(area, lat, lng);
  const rar = t(`kc.rarity.${rarity}` as TKey);
  return (
    <a className={`eb eb-${rarity}${dealing ? ' mg-deal' : ''}`} style={{ ['--i' as string]: order }} href={href} aria-label={`${name}, ${rar}, ${t('kc.no', { n: fmtCardNo(no) })}`}>
      {dealing && <MagicCover id={id} coat={coat} />}
      <Ebru seedKey={id} kind={rarity} coat={coat} />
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

/** Henüz tanışılmamış kedi: kartın arkası (kahve-kiremit ebru, ortada kedili madalyon). */
export function CardBack({ id, hint }: { id: string; hint: string }) {
  const t = useT();
  return (
    <div className="eb eb-backside" aria-label={t('kc.back')}>
      <Ebru seedKey={`back${id}`} kind="back" scale={1.5} />
      <span className="eb-medal">
        <span className="eb-medal-ring" aria-hidden="true">
          <CatSilhouette size={30} body="#F4EAD6" bg="#3A2B23" />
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
  /** Listede zaten inmiş küçük kopya: büyüğü inene kadar altta görünür. */
  previewUrl: string;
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
  coat?: string;
  reveal?: boolean;
  /** Açılış sürerken karta dokununca */
  onSkip?: () => void;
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
      className={`eb eb-big eb-${p.rarity} ct-${p.theme}${p.reveal ? ' eb-reveal' : ''}`}
      onClickCapture={p.reveal ? (e) => { e.stopPropagation(); p.onSkip?.(); } : undefined}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onPointerCancel={tilt.onPointerCancel}
    >
      <div className="eb-tilt">
        <Ebru seedKey={p.id} kind={p.rarity} coat={p.coat} />
        <div className="eb-page">
          <div className="eb-top">
            <span>{t('kc.no', { n: fmtCardNo(p.no) })}</span>
            <span className="eb-top-r">
              {t(`kc.rarity.${p.rarity}` as TKey)}
              <RarityGems rarity={p.rarity} />
            </span>
          </div>
          <div className="eb-arch">
            <div className={`eb-photo ${p.placing ? 'placing' : ''} ${p.loading ? 'skeleton' : ''}`} style={p.photoUrl ? { backgroundImage: `url(${p.photoUrl})${p.previewUrl && p.previewUrl !== p.photoUrl ? `, url(${p.previewUrl})` : ''}` } : undefined} role="img" aria-label={p.ariaLabel}>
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
            <div className="eb-bar" role="progressbar" aria-label={t('kc.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.progress.frac * 100)}>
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
        {p.reveal && <MagicCover id={p.id} coat={p.coat} ink big />}
      </div>
      {p.reveal && <Dust seedKey={p.id} n={44} />}
    </article>
  );
}
