import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { navigate, useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { EmptyState } from '../components/CatDetails';
import { ClockDial, useIstanbulHour } from '../components/CatClock';
import { LangContext, type TKey, useT } from '../i18n';
import { fmtHour } from '../lib/catClock';
import { shareOrDownload } from '../lib/image';
import { computeWrapped, defaultPeriod, inPeriod, type Period, periodFor, type PeriodKind, type Wrapped } from '../lib/wrapped';
import { renderWrappedCard } from '../lib/wrappedCard';
import { useWeekMoments } from '../components/WeekCard';
import { momentKey } from '../components/Postcard';
import { store } from '../data/store';
import type { WeekMoment } from '../lib/weekMoments';
import { renderWeekCard } from '../lib/weekCard';
import './wrapped.css';

const KINDS: PeriodKind[] = ['week', 'month', 'lastMonth', 'year'];

function usePeriodLabel() {
  const { lang } = useContext(LangContext);
  const locale = lang === 'tr' ? 'tr-TR' : 'en-GB';
  return (p: Period) => {
    if (p.kind !== 'week') return monthOrYear(p);
    const last = new Date(p.end.getTime() - 1);
    const sameMonth = p.start.getMonth() === last.getMonth();
    const from = p.start.toLocaleDateString(locale, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
    return `${from} – ${last.toLocaleDateString(locale, { day: 'numeric', month: sameMonth ? 'long' : 'short' })}`;
  };
  function monthOrYear(p: Period) {
    return p.month === null
      ? String(p.year)
      : p.start.toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { month: 'long', year: 'numeric' });
  }
}

function PeriodChips({ kind, onChange }: { kind: PeriodKind; onChange: (k: PeriodKind) => void }) {
  const t = useT();
  return (
    <div className="wr-periods" role="radiogroup" aria-label={t('wrapped.title')}>
      {KINDS.map((k) => (
        <button
          key={k}
          role="radio"
          aria-checked={kind === k}
          className={`chip ${kind === k ? 'chip-amber' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onChange(k);
          }}
        >
          {t(`wrapped.period.${k}` as TKey)}
        </button>
      ))}
    </div>
  );
}

function TopCatPhoto({ path }: { path: string | null }) {
  const url = usePhoto(path, true);
  return (
    <div className="wr-photo" style={url ? { backgroundImage: `url(${url})` } : undefined}>
      {!url && <CatSilhouette size={72} />}
    </div>
  );
}

/** `wide`: kare satırın tamamını kaplıyor, küçük kopya bulanık kalır. */
function WeekShot({ m, name, wide }: { m: WeekMoment; name: string; wide: boolean }) {
  const t = useT();
  const url = usePhoto(m.photoPath, !wide);
  return (
    <figure className="week-shot" style={url ? { backgroundImage: `url(${url})` } : undefined}>
      <figcaption>
        <strong>{name}</strong>
        <span>{m.moment ? t(momentKey(m.moment)) : t(m.isNew ? 'week.new' : 'week.again')}</span>
      </figcaption>
    </figure>
  );
}

export function WrappedScreen({ initial }: { initial?: string }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings, nicknames, session } = useApp();
  const label = usePeriodLabel();
  const hour = useIstanbulHour();
  const now = useMemo(() => new Date(), []);
  const [kind, setKind] = useState<PeriodKind>(() => {
    if (KINDS.includes(initial as PeriodKind)) return initial as PeriodKind;
    const last = periodFor('lastMonth', now);
    return defaultPeriod(now, sightings.some((s) => inPeriod(s.createdAt, last)));
  });
  const period = useMemo(() => periodFor(kind, now), [kind, now]);
  const w: Wrapped = useMemo(() => computeWrapped(sightings, cats, session.userId, period, nicknames), [sightings, cats, session.userId, period, nicknames]);
  const week = useWeekMoments();
  const isWeek = kind === 'week';
  const catName = (id: string) => nicknames[id] || cats.find((c) => c.id === id)?.name || '—';
  const kicker = isWeek ? t('week.title') : t('wrapped.intro.kicker');
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => setI(0), [kind]);

  // Dönemin kedisi için kullanıcının en son çektiği fotoğraf
  const topPhoto = useMemo(() => {
    if (!w.topCat) return null;
    const mine = sightings
      .filter((s) => s.catId === w.topCat!.id && s.photoPath && inPeriod(s.createdAt, period))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return mine[0]?.photoPath ?? w.topCat.photoPath;
  }, [w.topCat, sightings, period]);
  const topPhotoUrl = usePhoto(topPhoto);

  const fmtDay = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long' });
  };

  const slides: { key: string; tone: string; body: React.ReactNode }[] = [];
  if (w.sightings > 0) {
    slides.push({
      key: 'intro',
      tone: 'tone-tile',
      body: (
        <>
          <div className="wr-kicker">{kicker}</div>
          <h1 className="wr-period">{label(period)}</h1>
          <p className="wr-sub">{t('wrapped.intro.sub')}</p>
        </>
      ),
    });
    if (isWeek && week.length > 0)
      slides.push({
        key: 'moments',
        tone: 'tone-mist',
        body: (
          <>
            <div className="wr-kicker">{t('week.title')}</div>
            <div className={`week-grid n${week.length}`}>
              {week.map((m, n) => (
                <WeekShot key={m.sightingId} m={m} name={catName(m.catId)} wide={week.length === 1 || (week.length === 3 && n === 0)} />
              ))}
            </div>
          </>
        ),
      });
    slides.push({
      key: 'numbers',
      tone: 'tone-blue',
      body: (
        <>
          <div className="wr-kicker">{t('wrapped.numbers.title')}</div>
          <div className="wr-stats">
            {[
              [w.cats, t('wrapped.numbers.cats')],
              [w.sightings, t('wrapped.numbers.sightings')],
              [w.areas, t('wrapped.numbers.areas')],
              [w.activeDays, t('wrapped.numbers.days')],
            ].map(([n, l], k) => (
              <div key={k} className="wr-stat">
                <span className="wr-num">{n}</span>
                <span>{l}</span>
              </div>
            ))}
          </div>
          <p className="wr-sub">{w.longestRun > 1 ? t('wrapped.run', { n: w.longestRun }) : t('wrapped.runOne')}</p>
        </>
      ),
    });
    // Haftalık özet kısa kalsın: fotoğraflar, sayılar, paylaş.
    if (w.topCat && !isWeek)
      slides.push({
        key: 'top',
        tone: 'tone-mist',
        body: (
          <>
            <div className="wr-kicker">{t('wrapped.top.kicker')}</div>
            <TopCatPhoto path={topPhoto} />
            <h1 className="wr-catname">{w.topCat.name}</h1>
            <p className="wr-sub">
              {w.topCat.days > 1 || w.topCat.count > 1
                ? t('wrapped.top.line', { n: w.topCat.days, count: w.topCat.count })
                : t('wrapped.top.lineOne')}
            </p>
            <a className="btn btn-ghost btn-small wr-link" href={`#/cat/${w.topCat.id}`} onClick={(e) => e.stopPropagation()}>
              {t('map.open')}
            </a>
          </>
        ),
      });
    if (w.persona && !isWeek)
      slides.push({
        key: 'time',
        tone: 'tone-turq',
        body: (
          <>
            <div className="wr-kicker">{t('wrapped.time.kicker')}</div>
            <h1 className="wr-persona">{t(`wrapped.persona.${w.persona}` as TKey)}</h1>
            <p className="wr-sub">{t(`wrapped.personaLine.${w.persona}` as TKey)}</p>
            <div className="wr-dial">
              <ClockDial hist={w.hours} hour={hour} label={t(`wrapped.persona.${w.persona}` as TKey)} />
            </div>
            {w.peak && <p className="wr-sub">{t('wrapped.time.peak', { from: fmtHour(w.peak.start), to: fmtHour(w.peak.end) })}</p>}
          </>
        ),
      });
    if (!isWeek) slides.push({
      key: 'places',
      tone: 'tone-tile',
      body: (
        <>
          <div className="wr-kicker">{t('wrapped.places.kicker')}</div>
          <ul className="wr-list">
            {w.newCats > 0 && <li>{t('wrapped.places.new', { n: w.newCats })}</li>}
            {w.named > 0 && <li>{t('wrapped.places.named', { n: w.named })}</li>}
            {w.topArea && <li>{t('wrapped.places.topArea', { area: w.topArea.name, n: w.topArea.cats })}</li>}
            {w.bestDay && w.bestDay.cats > 1 && <li>{t('wrapped.places.bestDay', { date: fmtDay(w.bestDay.day), n: w.bestDay.cats })}</li>}
            {w.stamps > 0 && <li>{t('wrapped.places.stamps', { n: w.stamps })}</li>}
          </ul>
        </>
      ),
    });
    slides.push({ key: 'outro', tone: 'tone-blue', body: null });
  }

  const total = slides.length;
  const go = useCallback((d: number) => setI((cur) => Math.max(0, Math.min(total - 1, cur + d))), [total]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'Escape') navigate('/profile');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);
  useEffect(() => {
    stageRef.current?.focus({ preventScroll: true });
  }, [i]);

  const share = async () => {
    setBusy(true);
    setErr('');
    try {
      const blob = isWeek && week.length > 0 ? await renderWeekCard({
        title: t('week.title'),
        period: label(period),
        line: t('week.line', { cats: w.cats, areas: Math.max(1, w.areas) }),
        photos: await Promise.all(week.map(async (m) => ({ url: await store.photoUrl(m.photoPath), name: catName(m.catId) }))),
        footer: t('wrapped.cardFooter'),
      }) : await renderWrappedCard({
        kicker: t('wrapped.intro.kicker'),
        period: label(period),
        persona: w.persona ? t(`wrapped.persona.${w.persona}` as TKey) : '',
        personaLine: w.persona ? t(`wrapped.personaLine.${w.persona}` as TKey) : '',
        stats: [
          { value: w.cats, label: t('wrapped.numbers.cats') },
          { value: w.sightings, label: t('wrapped.numbers.sightings') },
          { value: w.areas, label: t('wrapped.numbers.areas') },
          { value: w.activeDays, label: t('wrapped.numbers.days') },
        ],
        topLabel: t('wrapped.cardTopCat'),
        topCat: w.topCat
          ? {
              name: w.topCat.name,
              line: w.topCat.days > 1 || w.topCat.count > 1 ? t('wrapped.top.line', { n: w.topCat.days, count: w.topCat.count }) : t('wrapped.top.lineOne'),
              photoUrl: topPhotoUrl,
            }
          : null,
        footer: t('wrapped.cardFooter'),
      });
      const slug = label(period).toLocaleLowerCase('tr').replace(/[^\p{L}\d]+/gu, '-');
      await shareOrDownload(blob, `keddy-ozet-${slug}.png`, `${t('wrapped.title')} · ${label(period)}`);
    } catch (e) {
      setErr(t('common.error', { msg: (e as Error).message }));
    }
    setBusy(false);
  };

  const closeBtn = (
    <a className="iconbtn wr-close" href="#/profile" aria-label={t('common.close')} onClick={(e) => e.stopPropagation()}>
      ×
    </a>
  );

  if (total === 0) {
    return (
      <div className="page wrapped-empty">
        <div className="pagebar wr-topbar">
          <PeriodChips kind={kind} onChange={setKind} />
          {closeBtn}
        </div>
        <EmptyState title={t('wrapped.empty.title')} text={t('wrapped.empty.body')}>
          <a className="btn btn-primary" href="#/catch">{t('wrapped.empty.cta')}</a>
        </EmptyState>
      </div>
    );
  }

  const slide = slides[i];
  return (
    <div className={`wrapped ${slide.tone}`}>
      <div className="wr-progress" aria-hidden="true">
        {slides.map((s, k) => (
          <span key={s.key} className={k < i ? 'done' : k === i ? 'on' : ''} />
        ))}
      </div>
      <div className="wr-topbar">
        <PeriodChips kind={kind} onChange={setKind} />
        {closeBtn}
      </div>
      <div
        ref={stageRef}
        className="wr-stage"
        tabIndex={-1}
        aria-live="polite"
        aria-label={t('wrapped.slide', { n: i + 1, total })}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          go(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
        }}
      >
        <div className="wr-slide" key={`${kind}-${slide.key}`}>
          {slide.key === 'outro' ? (
            <>
              <div className="wr-kicker">{t('wrapped.outro.kicker')}</div>
              <h1 className="wr-persona">{t('wrapped.outro.title')}</h1>
              <div className="wr-mini">
                <div className="wr-mini-period">{label(period)}</div>
                {w.persona && !isWeek && <div className="wr-mini-persona">{t(`wrapped.persona.${w.persona}` as TKey)}</div>}
                <div className="wr-mini-stats">
                  <span><b>{w.cats}</b> {t('wrapped.numbers.cats')}</span>
                  <span><b>{w.areas}</b> {t('wrapped.numbers.areas')}</span>
                </div>
              </div>
              <div className="wr-actions" onClick={(e) => e.stopPropagation()}>
                <button className="btn btn-primary" onClick={share} disabled={busy}>
                  {busy ? t('wrapped.making') : t('wrapped.share')}
                </button>
                <button className="btn btn-ghost" onClick={() => setI(0)}>{t('wrapped.again')}</button>
              </div>
              {err && <p className="error" role="alert">{err}</p>}
            </>
          ) : (
            slide.body
          )}
        </div>
      </div>
      <div className="wr-nav">
        <button className="iconbtn" onClick={() => go(-1)} disabled={i === 0} aria-label={t('wrapped.prev')}>‹</button>
        <span className="small">{t('wrapped.slide', { n: i + 1, total })}</span>
        <button className="iconbtn" onClick={() => go(1)} disabled={i === total - 1} aria-label={t('wrapped.next')}>›</button>
      </div>
    </div>
  );
}
