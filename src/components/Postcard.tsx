import { useContext, useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { type District, DISTRICTS, districtFor } from '../data/istanbulDistricts';
import { CAT_BODY, CAT_TAIL } from '../lib/logo';
import { store } from '../data/store';
import { snapToCell, type LatLng } from '../lib/geo';
import { LangContext, type TKey, useT } from '../i18n';
import { renderDistrictPostcard, shareOrDownload } from '../lib/image';
import { istanbulDay, type MomentId } from '../lib/moments';
import { paletteOf, postcardArtSvg } from '../lib/postcardArt';
import { postcardProgress, type PostcardProgress } from '../lib/postcards';
import type { Sighting } from '../data/types';
import { BackIcon } from './Icons';
import './postcards.css';

export const momentKey = (m: MomentId) => `moment.${m}` as TKey;

export function useFmtDate() {
  const { lang } = useContext(LangContext);
  return (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Date(iso).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { timeZone: 'Europe/Istanbul', ...opts });
}

/** Pul kenarındaki diş delikleri (maske). */
function Perforation({ id, w, h, step = 5.2, r = 2 }: { id: string; w: number; h: number; step?: number; r?: number }) {
  const nx = Math.round(w / step);
  const ny = Math.round(h / step);
  const sx = w / nx;
  const sy = h / ny;
  return (
    <mask id={id}>
      <rect width={w} height={h} fill="#fff" />
      <g fill="#000">
        {Array.from({ length: nx + 1 }, (_, i) => (
          <g key={`x${i}`}>
            <circle cx={i * sx} cy="0" r={r} />
            <circle cx={i * sx} cy={h} r={r} />
          </g>
        ))}
        {Array.from({ length: ny + 1 }, (_, i) => (
          <g key={`y${i}`}>
            <circle cx="0" cy={i * sy} r={r} />
            <circle cx={w} cy={i * sy} r={r} />
          </g>
        ))}
      </g>
    </mask>
  );
}

/** İlçe resmi, pul içinde kullanmak için (tek seferlik veri adresi). */
function useArtUri(d: District, uid: string) {
  return useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(postcardArtSvg(d, `st${uid}`, { w: 300, h: 200 }))}`, [d, uid]);
}

/**
 * Büyük pul: dişli kenar, beyaz pay, ortada ilçenin kartpostal resmi (kırpılmış), altta ilçe adı şeridi,
 * köşede "34" değer rozeti ve küçük kedi. Gerçek bir hatıra pulu gibi.
 */
export function StampArt({ d, uid }: { d: District; uid: string }) {
  const t = useT();
  const pal = paletteOf(d);
  const m = `pcm-${uid}`;
  const c = `pcc-${uid}`;
  const art = useArtUri(d, uid);
  return (
    <svg className="pc-stampart" viewBox="0 0 64 80" aria-hidden="true">
      <defs>
        <Perforation id={m} w={64} h={80} />
        <clipPath id={c}>
          <rect x="6" y="6" width="52" height="54" />
        </clipPath>
      </defs>
      <g mask={`url(#${m})`}>
        <rect width="64" height="80" fill="#FFFDF7" />
        <g clipPath={`url(#${c})`}>
          <rect x="6" y="6" width="52" height="54" fill={pal.sun} />
          <image href={art} x="-14" y="6" width="92" height="61" preserveAspectRatio="xMidYMid slice" />
        </g>
        <rect x="6" y="6" width="52" height="54" fill="none" stroke={pal.deep} strokeWidth=".8" />
        <rect x="6" y="60" width="52" height="14" fill={pal.deep} />
        <text x="32" y="66.6" textAnchor="middle" fontSize="5.4" fontWeight="700" letterSpacing=".5" fill="#FFFDF7" fontFamily="Playfair Display, Georgia, serif">
          {d.name.toLocaleUpperCase('tr')}
        </text>
        <text x="32" y="72" textAnchor="middle" fontSize="3.3" fontWeight="800" letterSpacing=".7" fill="#FFFDF7" fillOpacity=".8" fontFamily="DM Sans, system-ui, sans-serif">
          {t('pc.post')}
        </text>
        <circle cx="13.5" cy="13.5" r="6" fill="#FFFDF7" stroke={pal.deep} strokeWidth=".7" />
        <text x="13.5" y="16.2" textAnchor="middle" fontSize="7.2" fontWeight="700" fill={pal.deep} fontFamily="Playfair Display, Georgia, serif">34</text>
      </g>
    </svg>
  );
}

/** İkinci, küçük pul: oturan kedi silüeti ve "İstanbul"; ilçenin vurgu renginde. */
export function MiniStamp({ d, uid }: { d: District; uid: string }) {
  const pal = paletteOf(d);
  const m = `pcn-${uid}`;
  return (
    <svg className="pc-ministamp" viewBox="0 0 44 54" aria-hidden="true">
      <defs>
        <Perforation id={m} w={44} h={54} step={4.6} r={1.7} />
      </defs>
      <g mask={`url(#${m})`}>
        <rect width="44" height="54" fill="#FFFDF7" />
        <rect x="4.5" y="4.5" width="35" height="45" fill={pal.accent} />
        <circle cx="27" cy="20" r="8" fill="#FFFDF7" fillOpacity=".22" />
        <path d="M4.5 40q4-3 8 0t8 0 8 0 8 0 3 0v9.5h-35z" fill="#FFFDF7" fillOpacity=".18" />
        <g transform="translate(10 13) scale(.075) translate(-96 -60)" fill="#FFFDF7">
          <path d={CAT_BODY} />
          <path d={CAT_TAIL} fill="none" stroke="#FFFDF7" strokeWidth="15" strokeLinecap="round" />
        </g>
        <text x="22" y="47" textAnchor="middle" fontSize="4.2" fontWeight="800" letterSpacing=".6" fill="#FFFDF7" fontFamily="DM Sans, system-ui, sans-serif">İSTANBUL</text>
        <text x="36" y="11" textAnchor="end" fontSize="5.4" fontWeight="700" fill="#FFFDF7" fontFamily="Playfair Display, Georgia, serif">7½</text>
      </g>
    </svg>
  );
}

/** Pulun üstüne binen yuvarlak posta damgası: ilçe adı ve tarih, dalgalı iptal çizgileri; mürekkep hafif pürüzlü. */
export function Postmark({ d, date, uid, color }: { d: District; date: string; uid: string; color: string }) {
  const f = `pcf-${uid}`;
  const top = `pct-${uid}`;
  const bottom = `pcb-${uid}`;
  return (
    <svg className="pc-postmark" viewBox="0 0 132 64" aria-hidden="true">
      <defs>
        <filter id={f} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed={d.id.length} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1" result="d" />
          <feComponentTransfer in="n" result="holes">
            <feFuncA type="discrete" tableValues="1 1 1 1 1 0 1 1 1 1" />
          </feComponentTransfer>
          <feComposite in="d" in2="holes" operator="in" />
        </filter>
        <path id={top} d="M77 32a23 23 0 0 1 46 0" />
        <path id={bottom} d="M74.5 32a25.5 25.5 0 0 0 51 0" />
      </defs>
      <g filter={`url(#${f})`} fill="none" stroke={color} transform="rotate(-8 100 32)">
        <circle cx="100" cy="32" r="29" strokeWidth="1.7" />
        <circle cx="100" cy="32" r="17" strokeWidth=".9" />
        <path d="M2 20q6-5 12 0t12 0 12 0 12 0 12 0 12 0M2 30q6-5 12 0t12 0 12 0 12 0 12 0 12 0M2 40q6-5 12 0t12 0 12 0 12 0 12 0 12 0M2 50q6-5 12 0t12 0 12 0 12 0 12 0" strokeWidth="1.5" />
        <g fill={color} stroke="none" fontFamily="DM Sans, system-ui, sans-serif" fontWeight="800">
          <text fontSize="6.2" letterSpacing="1.2" textAnchor="middle">
            <textPath href={`#${top}`} startOffset="50%">{d.name.toLocaleUpperCase('tr')}</textPath>
          </text>
          <text fontSize="5.6" letterSpacing="1.4" textAnchor="middle">
            <textPath href={`#${bottom}`} startOffset="50%">İSTANBUL · 34</textPath>
          </text>
          <text x="100" y="34.5" fontSize="7" textAnchor="middle" fontWeight="700">{date}</text>
        </g>
      </g>
    </svg>
  );
}

/** Pul ve damga birlikte (açılmış kartların sağ üst köşesi). */
function Stamp({ d, date, uid }: { d: District; date: string; uid: string }) {
  const pal = paletteOf(d);
  return (
    <span className="pcard-stamp">
      <MiniStamp d={d} uid={uid} />
      <StampArt d={d} uid={uid} />
      <Postmark d={d} date={date} uid={uid} color={pal.deep} />
    </span>
  );
}

/** İlçenin albüm numarası (alfabetik liste sırası). */
export const postcardNo = (d: District) => String(DISTRICTS.findIndex((x) => x.id === d.id) + 1).padStart(2, '0');

function LockGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Kartpostalın önyüzü: resim, altında dergi künyesi gibi ilçe adı; açıksa pul ve damga, kilitliyse soluk resim ve ilerleme. */
export function PostcardFront({ p, big = false }: { p: PostcardProgress; big?: boolean }) {
  const t = useT();
  const fmt = useFmtDate();
  const { lang } = useContext(LangContext);
  const d = p.district;
  const pal = paletteOf(d);
  const uid = `${d.id}${big ? 'b' : 'g'}`;
  const svg = useMemo(() => postcardArtSvg(d, uid), [d, uid]);
  return (
    <div className={`pcard-wrap ${big ? 'big' : ''} ${p.unlocked ? 'open' : 'locked'}`}>
      <div className="pcard-edge">
        <div className={`pcard ${p.unlocked ? 'open' : 'locked'}`} style={{ ['--pc-ink' as string]: pal.ink, ['--pc-accent' as string]: pal.accent, ['--pc-deep' as string]: pal.deep, ['--pc-sun' as string]: pal.sun }}>
          <div className="pcard-art">
            <span className="pcard-svg" dangerouslySetInnerHTML={{ __html: svg }} />
            <span className="pcard-hello" aria-hidden={!p.unlocked}>
              <span className="pcard-hello-k">{t('pc.hello')}</span>
              <span className={`pcard-hello-n ${d.name.length > 9 ? 'long' : ''}`}>{d.name}</span>
            </span>
            {p.unlocked && p.unlockedAt ? (
              <Stamp d={d} uid={uid} date={fmt(p.unlockedAt, { day: '2-digit', month: '2-digit', year: '2-digit' })} />
            ) : (
              <span className="pcard-slot" aria-hidden="true">
                <LockGlyph />
                <span>{t('pc.slot')}</span>
              </span>
            )}
          </div>
          <div className="pcard-cap">
            <span className="pcard-kicker">
              <span>{t(`pc.side.${d.side}` as TKey)}</span>
              <span className="pcard-no">{t('pc.no', { n: postcardNo(d), total: DISTRICTS.length })}</span>
            </span>
            {p.unlocked ? (
              <span className="pcard-line">{d.line[lang]}</span>
            ) : (
              <span className="pcard-prog">
                <span className="pcard-dots" aria-hidden="true">
                  {p.slots.map((s, i) => (
                    <i key={s.moment} className={i < p.done ? 'on' : ''} />
                  ))}
                </span>
                {t('pc.progress', { n: p.done, total: p.total })}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Kartpostalın arka yüzü: hava postası şeritli kenar, mavi mürekkeple not, iki pul ve damga, adres satırları. */
function PostcardBack({ p, catName }: { p: PostcardProgress<Sighting>; catName: (id: string) => string }) {
  const t = useT();
  const fmt = useFmtDate();
  const { lang } = useContext(LangContext);
  const { session } = useApp();
  const d = p.district;
  const pal = paletteOf(d);
  const uid = `${d.id}k`;
  return (
    <div className="pcard-wrap big open">
      <div className="pcard-edge">
        <div className="pcard pcard-back open" style={{ ['--pc-ink' as string]: pal.ink, ['--pc-accent' as string]: pal.accent, ['--pc-deep' as string]: pal.deep }}>
          <div className="pcb-inner">
            <div className="pcb-head">
              <span className="pcb-title">KARTPOSTAL</span>
              <span className="pcb-orn" aria-hidden="true">✦</span>
              <span className="pcb-title">POSTCARD</span>
            </div>
            <div className="pcb-cols">
              <div className="pcb-note">
                <p className="pcb-line">{d.line[lang]}!</p>
                <ul>
                  {p.slots.map((s) => (
                    <li key={s.moment}>
                      {t(momentKey(s.moment))}
                      {s.sighting && <span> · {catName(s.sighting.catId)}</span>}
                    </li>
                  ))}
                </ul>
                <p className="pcb-sign">{t('pc.sign', { district: d.name })}</p>
              </div>
              <span className="pcb-spine" aria-hidden="true">
                Keddy · {t('kc.series')} · {t('pc.no', { n: postcardNo(d), total: DISTRICTS.length })}
              </span>
              <div className="pcb-addr">
                <span className="pcb-stamp">
                  <MiniStamp d={d} uid={uid} />
                  <StampArt d={d} uid={uid} />
                  <Postmark d={d} uid={uid} color={pal.deep} date={p.unlockedAt ? fmt(p.unlockedAt, { day: '2-digit', month: '2-digit', year: '2-digit' }) : ''} />
                </span>
                <span className="pcb-air">{t('pc.airmail')}</span>
                <span className="pcb-to">{t('pc.to')}</span>
                <span className="pcb-row">{session.username ? `@${session.username}` : t('pc.toCollection')}</span>
                <span className="pcb-row">{t('pc.toCollection')}</span>
                <span className="pcb-row">{d.name} · İstanbul</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Albüm: bütün ilçeler, açılanlar / yoldakiler / kilitliler. */
export function PostcardAlbum({ cards }: { cards: PostcardProgress[] }) {
  const t = useT();
  const enabled = usePostcardsEnabled();
  const open = cards.filter((c) => c.unlocked);
  const going = cards.filter((c) => !c.unlocked && c.started);
  const rest = cards.filter((c) => !c.unlocked && !c.started);
  const group = (title: string, list: PostcardProgress[]) =>
    list.length > 0 && (
      <section className="pc-group">
        <h3 className="pc-group-title">
          {title} <span className="muted">{list.length}</span>
        </h3>
        <div className="pc-grid">
          {list.map((c) => (
            <a key={c.district.id} className="pc-cell" href={`#/collection/postcards/${c.district.id}`} aria-label={c.unlocked ? c.district.name : `${c.district.name}, ${t('pc.progress', { n: c.done, total: c.total })}`}>
              <PostcardFront p={c} />
            </a>
          ))}
        </div>
      </section>
    );
  return (
    <div className="pc-album">
      <div className="pc-head">
        <h2>{t('pc.title')}</h2>
        <span className="chip chip-static chip-count-lg">{t('pc.count', { n: open.length, total: cards.length })}</span>
      </div>
      <p className="muted small intro">{t('pc.intro')}</p>
      {!enabled && <p className="pc-note small">{t('pc.notReady')}</p>}
      {enabled && open.length === 0 && <p className="pc-empty small">{t('pc.empty')}</p>}
      {group(t('pc.group.unlocked'), open)}
      {group(t('pc.group.progress'), going)}
      {group(t('pc.group.locked'), rest)}
    </div>
  );
}

/** Kartpostal ayrıntısı: büyük kart, selam satırı, an listesi, kurallar ve paylaş. */
export function PostcardDetail({ p }: { p: PostcardProgress<Sighting> }) {
  const t = useT();
  const fmt = useFmtDate();
  const { lang } = useContext(LangContext);
  const { cats, nicknames } = useApp();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const d = p.district;
  const pal = paletteOf(d);
  const catName = (id: string) => nicknames[id] || cats.find((c) => c.id === id)?.name || '—';
  const used = p.slots.filter((s) => s.sighting);
  const distinctDays = new Set(used.map((s) => istanbulDay(s.sighting!.createdAt))).size;

  const share = async () => {
    setErr('');
    setBusy(true);
    try {
      const blob = await renderDistrictPostcard({
        artSvg: postcardArtSvg(d, `${d.id}x`, { w: 1200, h: 800 }),
        name: d.name,
        kicker: `${t(`pc.side.${d.side}` as TKey)} · İstanbul`,
        line: d.line[lang],
        checklistTitle: t('pc.checklist'),
        rows: p.slots.map((s) => ({ label: t(momentKey(s.moment)), cat: s.sighting ? catName(s.sighting.catId) : '' })),
        stampText: t('pc.stampDate'),
        date: p.unlockedAt ? fmt(p.unlockedAt) : '',
        footer: t('pc.from'),
        colors: { ink: pal.ink, deep: pal.deep, accent: pal.accent, sun: pal.sun, sea: pal.sea },
      });
      await shareOrDownload(blob, t('pc.cardFile', { id: d.id }), `${d.line[lang]} · Keddy`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pc-detail">
      <div className="pagebar">
        <a className="iconbtn" href="#/collection/postcards" aria-label={t('pc.back')}>
          <BackIcon />
        </a>
        <span className="pc-detail-crumb">{t('pc.back')}</span>
      </div>
      {p.unlocked ? (
        // Karta dokununca döner; klavye ve ekran okuyucu için aşağıdaki düğme var.
        <div className={`pc-flip ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)}>
          <div className="pc-flip-inner">
            <div className="pc-face pc-front" aria-hidden={flipped}>
              <PostcardFront p={p} big />
            </div>
            <div className="pc-face pc-backface" aria-hidden={!flipped}>
              <PostcardBack p={p} catName={catName} />
            </div>
          </div>
        </div>
      ) : (
        <PostcardFront p={p} big />
      )}
      {p.unlocked && (
        <button type="button" className="linkbtn pc-flip-btn" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
          ↻ {flipped ? t('pc.flipFront') : t('pc.flip')}
        </button>
      )}
      <p className="muted small pc-status">
        {p.unlocked && p.unlockedAt ? t('pc.unlockedOn', { date: fmt(p.unlockedAt, { day: 'numeric', month: 'long', year: 'numeric' }) }) : `${t('pc.locked')} · ${t('pc.progress', { n: p.done, total: p.total })}`}
      </p>

      <section className="panel pc-check">
        <h2>{t('pc.checklist')}</h2>
        <ul>
          {p.slots.map((s) => (
            <li key={s.moment} className={s.sighting ? 'done' : ''}>
              <span className="task-check-sm" aria-hidden="true">
                {s.sighting && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                )}
              </span>
              <span className="grow">
                <strong>{t(momentKey(s.moment))}</strong>
                <span className="muted small">
                  {s.sighting ? (
                    <a href={`#/cat/${s.sighting.catId}`}>{t('pc.slotDone', { name: catName(s.sighting.catId), date: fmt(s.sighting.createdAt, { day: 'numeric', month: 'short' }) })}</a>
                  ) : (
                    t('pc.slotMissing')
                  )}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="pc-rules">
          <span className={`pc-rule ${used.length === p.total ? 'ok' : ''}`}>{t('pc.rule.cats')}</span>
          <span className={`pc-rule ${distinctDays >= 2 ? 'ok' : ''}`}>{t('pc.rule.days')}</span>
        </div>
        {p.needsAnotherDay && <p className="small pc-note">{t('pc.needDay')}</p>}
        {!p.unlocked && !p.needsAnotherDay && <p className="muted small">{t('pc.howTo', { district: d.name })}</p>}
      </section>

      <div className="actions stack">
        {p.unlocked ? (
          <button className="btn btn-primary" onClick={share} disabled={busy}>
            {t('pc.share')}
          </button>
        ) : (
          <a className="btn btn-primary" href="#/catch">
            {t('pc.catch')}
          </a>
        )}
      </div>
      {err && <p className="error">{t('common.error', { msg: err })}</p>}
    </div>
  );
}

/** Sunucuda kedi anı desteği (migration 0010) var mı? Yerel modda her zaman var. */
export function usePostcardsEnabled(): boolean {
  const [on, setOn] = useState(store.mode === 'local');
  useEffect(() => {
    let alive = true;
    store.postcardsEnabled().then((v) => alive && setOn(v), () => {});
    return () => {
      alive = false;
    };
  }, []);
  return on;
}

/**
 * Yakalama ekranı: "Bu an hangisi?" İsteğe bağlı tek seçim. Yalnızca kedinin bulunduğu ilçenin
 * listesindeki anlar gösterilir (ilçe, sunucudaki gibi ızgaraya yuvarlanmış konumdan bulunur);
 * zaten tamamlanmış anlar "tamam" etiketiyle görünür.
 */
export function MomentPicker({ pos, value, onChange }: { pos: LatLng; value: MomentId | null; onChange: (m: MomentId | null) => void }) {
  const t = useT();
  const { sightings } = useApp();
  const district = useMemo(() => districtFor(snapToCell(pos)), [pos]);
  const progress = useMemo(() => postcardProgress(district, sightings), [district, sightings]);
  return (
    <section className="panel moment-panel" aria-labelledby="moment-q">
      <div className="moment-head">
        <h2 id="moment-q">{t('moment.q')}</h2>
        <span className="moment-district"><span lang="tr">{district.name}</span> · {t('pc.progress', { n: progress.done, total: progress.total })}</span>
      </div>
      <p className="muted small">{t('moment.hint', { district: district.name })}</p>
      <div className="moment-row" role="radiogroup" aria-labelledby="moment-q">
        {progress.slots.map((s) => (
          <button
            key={s.moment}
            type="button"
            role="radio"
            aria-checked={value === s.moment}
            className={`chip moment-chip ${value === s.moment ? 'on' : ''}`}
            onClick={() => onChange(value === s.moment ? null : s.moment)}
          >
            {t(momentKey(s.moment))}
            {s.sighting && (
              <span className="moment-done" title={t('moment.doneTag')} aria-label={t('moment.doneTag')}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
            )}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={value === null} className={`chip moment-chip ghost ${value === null ? 'on' : ''}`} onClick={() => onChange(null)}>
          {t('moment.none')}
        </button>
      </div>
    </section>
  );
}
