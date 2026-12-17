import { useContext, useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { type District, districtFor } from '../data/istanbulDistricts';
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

/** Kartpostal pulu ve üstüne binen damga (açılmış kartlarda). Sayfa başındaki Postmark ile aynı dil. */
function Stamp({ d, date }: { d: District; date: string }) {
  const pal = paletteOf(d);
  return (
    <svg className="pcard-stamp" viewBox="0 0 120 84" aria-hidden="true">
      <g transform="translate(58 4)">
        <rect x="0" y="0" width="58" height="70" fill={pal.sun} stroke="#FBF6EF" strokeWidth="5" strokeDasharray="0.1 6.2" strokeLinecap="round" />
        <rect x="5" y="5" width="48" height="60" fill="none" stroke={pal.deep} strokeOpacity=".35" strokeWidth="1" />
        <text x="29" y="33" textAnchor="middle" fontSize="22" fontWeight="700" fill={pal.deep} fontFamily="Playfair Display, Georgia, serif">
          {d.name.slice(0, 1)}
        </text>
        <text x="29" y="56" textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="1" fill={pal.deep} fontFamily="DM Sans, system-ui, sans-serif">
          34
        </text>
      </g>
      <g fill="none" stroke={pal.accent} strokeOpacity=".8" transform="rotate(-10 44 46)">
        <circle cx="44" cy="46" r="24" strokeWidth="1.8" />
        <circle cx="44" cy="46" r="18.5" strokeWidth="1" />
        <path d="M2 34q5-4 10 0t10 0M2 42q5-4 10 0t10 0M2 50q5-4 10 0t10 0" strokeWidth="1.5" />
      </g>
      <g transform="rotate(-10 44 46)" fill={pal.accent} fillOpacity=".9" fontFamily="DM Sans, system-ui, sans-serif" textAnchor="middle">
        <text x="44" y="44" fontSize="6.6" fontWeight="700" letterSpacing=".8">İSTANBUL</text>
        <text x="44" y="53" fontSize="6.4" fontWeight="600">{date}</text>
      </g>
    </svg>
  );
}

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
            <Stamp d={d} date={fmt(p.unlockedAt, { day: '2-digit', month: '2-digit', year: '2-digit' })} />
          ) : (
            <span className="pcard-slot" aria-hidden="true">
              <LockGlyph />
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
          <span className={`pcard-name ${d.name.length > 10 ? 'long' : ''}`}>{d.name}</span>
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
      <PostcardFront p={p} big />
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
