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

const PERF = Array.from({ length: 11 }, (_, i) => i);

/** Dişli kenarlı posta pulu: ilçenin renkleriyle, ortasında oturan sokak kedisi ve deniz. */
export function StampArt({ d, uid }: { d: District; uid: string }) {
  const t = useT();
  const pal = paletteOf(d);
  const m = `pcm-${uid}`;
  return (
    <svg className="pc-stampart" viewBox="0 0 60 72" aria-hidden="true">
      <defs>
        <mask id={m}>
          <rect width="60" height="72" fill="#fff" />
          {PERF.map((i) => (
            <g key={i} fill="#000">
              <circle cx={3 + i * 5.4} cy="0" r="2.1" />
              <circle cx={3 + i * 5.4} cy="72" r="2.1" />
              {i < 14 && <circle cx="0" cy={3 + i * 6.6} r="2.1" />}
              {i < 14 && <circle cx="60" cy={3 + i * 6.6} r="2.1" />}
            </g>
          ))}
        </mask>
      </defs>
      <g mask={`url(#${m})`}>
        <rect width="60" height="72" fill="#FFFDF7" />
        <rect x="5" y="5" width="50" height="62" fill={pal.sun} />
        <circle cx="38" cy="30" r="9" fill="#FFFDF7" fillOpacity=".55" />
        <rect x="5" y="46" width="50" height="21" fill={pal.sea} fillOpacity=".55" />
        <path d="M9 53q3-2 6 0t6 0M30 58q3-2 6 0t6 0M40 51q3-2 6 0t6 0" fill="none" stroke="#FFFDF7" strokeOpacity=".7" strokeWidth=".9" strokeLinecap="round" />
        <g transform="translate(13 19) scale(.083) translate(-96 -60)" fill={pal.deep}>
          <path d={CAT_BODY} />
          <path d={CAT_TAIL} fill="none" stroke={pal.deep} strokeWidth="15" strokeLinecap="round" />
        </g>
        <rect x="5" y="5" width="50" height="62" fill="none" stroke={pal.deep} strokeOpacity=".35" strokeWidth=".7" />
        <text x="9" y="13.5" fontSize="7.5" fontWeight="700" fill={pal.deep} fontFamily="Playfair Display, Georgia, serif">34</text>
        <text x="30" y="63.5" textAnchor="middle" fontSize="4.6" fontWeight="800" letterSpacing=".5" fill="#FFFDF7" fontFamily="DM Sans, system-ui, sans-serif">
          {t('pc.post')}
        </text>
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
      <StampArt d={d} uid={uid} />
      <Postmark d={d} date={date} uid={uid} color={pal.accent} />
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
  const d = p.district;
  const pal = paletteOf(d);
  const svg = useMemo(() => postcardArtSvg(d, `${d.id}${big ? 'b' : 'g'}`), [d, big]);
  return (
    <div className={`pcard-wrap ${big ? 'big' : ''}`}>
      <div className={`pcard ${p.unlocked ? 'open' : 'locked'}`} style={{ ['--pc-ink' as string]: pal.ink, ['--pc-accent' as string]: pal.accent }}>
        <div className="pcard-art">
          <span className="pcard-svg" dangerouslySetInnerHTML={{ __html: svg }} />
          {p.unlocked && p.unlockedAt ? (
            <Stamp d={d} uid={`${d.id}${big ? 'b' : 'g'}`} date={fmt(p.unlockedAt, { day: '2-digit', month: '2-digit', year: '2-digit' })} />
          ) : (
            <span className="pcard-slot" aria-hidden="true">
              <LockGlyph />
              <span>{t('pc.slot')}</span>
            </span>
          )}
        </div>
        <div className="pcard-cap">
          <span className="pcard-kicker">
            {t(`pc.side.${d.side}` as TKey)}
            {!p.unlocked && (
              <span className="pcard-prog">
                <span className="pcard-dots" aria-hidden="true">
                  {p.slots.map((s, i) => (
                    <i key={s.moment} className={i < p.done ? 'on' : ''} />
                  ))}
                </span>
                {p.done}/{p.total}
              </span>
            )}
          </span>
          <span className="pcard-namerow">
            <span className={`pcard-name ${d.name.length > 10 ? 'long' : ''}`}>{d.name}</span>
            <span className="pcard-no">{t('pc.no', { n: postcardNo(d), total: DISTRICTS.length })}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

/** Kartpostalın arka yüzü: el yazısı gibi not (anlar ve kediler), pul, damga ve adres satırları. */
function PostcardBack({ p, catName }: { p: PostcardProgress<Sighting>; catName: (id: string) => string }) {
  const t = useT();
  const fmt = useFmtDate();
  const { lang } = useContext(LangContext);
  const { session } = useApp();
  const d = p.district;
  const pal = paletteOf(d);
  return (
    <div className="pcard pcard-back open" style={{ ['--pc-ink' as string]: pal.ink, ['--pc-accent' as string]: pal.accent }}>
      <div className="pcb-head">
        <span>{t('pc.no', { n: postcardNo(d), total: DISTRICTS.length })}</span>
        <span className="pcb-title">KARTPOSTAL · POSTCARD</span>
        <span>Keddy</span>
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
        <div className="pcb-addr">
          <span className="pcb-stamp">
            <StampArt d={d} uid={`${d.id}k`} />
            <Postmark d={d} uid={`${d.id}k`} color={pal.accent} date={p.unlockedAt ? fmt(p.unlockedAt, { day: '2-digit', month: '2-digit', year: '2-digit' }) : ''} />
          </span>
          <span className="pcb-to">{t('pc.to')}</span>
          <span className="pcb-row">{session.username ? `@${session.username}` : t('pc.toCollection')}</span>
          <span className="pcb-row">{t('pc.toCollection')}</span>
          <span className="pcb-row">{d.name} · İstanbul</span>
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
      <p className="pc-line" style={{ color: pal.accent }}>“{d.line[lang]}”</p>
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
