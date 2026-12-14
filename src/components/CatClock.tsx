import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import { type TKey, useT } from '../i18n';
import {
  type CatClock,
  clockFor,
  favoriteDaypart,
  fmtHour,
  type Histogram,
  istanbulHour,
  likelyAround,
  ownHistograms,
  peakWindow,
} from '../lib/catClock';
import './clock.css';

// Ortak veri oturum boyunca önbellekte tutulur; yeni görme eklenince yenilenir.
let cache: { key: number; data: Record<string, Histogram> } | null = null;
let inflight: Promise<Record<string, Histogram>> | null = null;

function loadCommunity(key: number): Promise<Record<string, Histogram>> {
  if (cache && cache.key === key) return Promise.resolve(cache.data);
  inflight ??= store
    .catHours()
    .catch(() => ({}))
    .then((data) => {
      cache = { key, data };
      inflight = null;
      return data;
    });
  return inflight;
}

/** İstanbul saatiyle şu anki saat; dakikada bir yenilenir. */
export function useIstanbulHour(): number {
  const [h, setH] = useState(() => istanbulHour(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setH(istanbulHour(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return h;
}

export function useCatClocks() {
  const { sightings } = useApp();
  const [community, setCommunity] = useState<Record<string, Histogram>>(() => cache?.data ?? {});
  useEffect(() => {
    let alive = true;
    loadCommunity(sightings.length).then((d) => alive && setCommunity(d));
    return () => {
      alive = false;
    };
  }, [sightings.length]);
  const own = useMemo(() => ownHistograms(sightings), [sightings]);
  const hour = useIstanbulHour();
  const get = useCallback((catId: string) => clockFor(catId, community, own), [community, own]);
  return { get, hour };
}

/** "Genelde akşamları görülür · En çok 19:00–22:00 arası" */
export function useClockSummary() {
  const t = useT();
  return (clock: CatClock) => {
    const part = favoriteDaypart(clock.hist);
    const peak = peakWindow(clock.hist);
    return {
      usually: part ? t('clock.usually', { part: t(`clock.part.${part}` as TKey) }) : '',
      peak: peak ? t('clock.peak', { from: fmtHour(peak.start), to: fmtHour(peak.end) }) : '',
    };
  };
}

const R0 = 44; // iç yarıçap
const R1 = 96; // en uzun çubuğun ucu

function polar(r: number, hour: number) {
  const a = ((hour / 24) * 360 - 90) * (Math.PI / 180);
  return [r * Math.cos(a), r * Math.sin(a)];
}

/** 24 saatlik kadran: her saat bir çubuk, en yoğun pencere koyu, şimdiki saat turkuaz. */
export function ClockDial({ hist, hour, label }: { hist: Histogram; hour: number; label: string }) {
  const t = useT();
  const max = Math.max(1, ...hist);
  const peak = peakWindow(hist);
  const inPeak = (h: number) => !!peak && ((h - peak.start + 24) % 24) < 3;
  // Gece yayı (19:00–06:00): hafif gölge
  const [nx0, ny0] = polar(R1 + 6, 19);
  const [nx1, ny1] = polar(R1 + 6, 6);
  return (
    <svg className="clock-dial" viewBox="-128 -128 256 256" role="img" aria-label={label}>
      <path d={`M ${nx0} ${ny0} A ${R1 + 6} ${R1 + 6} 0 0 1 ${nx1} ${ny1}`} className="clock-night" />
      <circle r={R1 + 6} className="clock-ring" />
      <circle r={R0 - 6} className="clock-core" />
      {hist.map((n, h) => {
        const len = n === 0 ? 3 : 8 + ((R1 - R0 - 8) * n) / max;
        const [x0, y0] = polar(R0, h + 0.5);
        const [x1, y1] = polar(R0 + len, h + 0.5);
        return (
          <line key={h} x1={x0} y1={y0} x2={x1} y2={y1} className={`clock-bar ${n === 0 ? 'zero' : inPeak(h) ? 'peak' : ''}`} />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const [x, y] = polar(R1 + 22, h);
        return (
          <text key={h} x={x} y={y + 4} className="clock-label">
            {String(h).padStart(2, '0')}
          </text>
        );
      })}
      {(() => {
        const [x0, y0] = polar(R0 - 2, hour + 0.5);
        const [x1, y1] = polar(R1 + 6, hour + 0.5);
        return (
          <g className="clock-now">
            <line x1={x0} y1={y0} x2={x1} y2={y1} />
            <circle cx={x1} cy={y1} r={4} />
          </g>
        );
      })()}
      {peak ? (
        <>
          <text y={-2} className="clock-center-big">{`${String(peak.start).padStart(2, '0')}–${String(peak.end).padStart(2, '0')}`}</text>
          <text y={15} className="clock-center-small">{t('clock.peakShort')}</text>
        </>
      ) : (
        <text y={5} className="clock-center-small">{fmtHour(hour)}</text>
      )}
    </svg>
  );
}

/** Harita kartı için ince şerit: 24 küçük çubuk ve şimdiki saat işareti. */
export function ClockStrip({ hist, hour }: { hist: Histogram; hour: number }) {
  const max = Math.max(1, ...hist);
  return (
    <div className="clock-strip" aria-hidden="true">
      {hist.map((n, h) => (
        <span key={h} className={h === hour ? 'now' : ''} style={{ height: `${n === 0 ? 8 : 20 + (80 * n) / max}%` }} />
      ))}
    </div>
  );
}

/** Kedi kartındaki bölüm. */
export function CatClockPanel({ catId, name }: { catId: string; name: string }) {
  const t = useT();
  const { get, hour } = useCatClocks();
  const summarize = useClockSummary();
  const clock = get(catId);
  const s = clock ? summarize(clock) : null;
  return (
    <section className="panel clock-panel" aria-labelledby="clock-title">
      <h2 id="clock-title">{t('clock.title')}</h2>
      {!clock || !s ? (
        <p className="muted small">{t('clock.empty')}</p>
      ) : (
        <div className="clock-body">
          <ClockDial hist={clock.hist} hour={hour} label={t('clock.aria', { name, summary: `${s.usually}. ${s.peak}.` })} />
          <div className="clock-text">
            <div className="clock-usually">{s.usually}</div>
            <div className="muted small">{s.peak}</div>
            {likelyAround(clock.hist, hour) && <span className="chip chip-static clock-now-chip">{t('clock.aroundNow')}</span>}
            <p className="muted tiny">
              {clock.source === 'community' ? t('clock.sourceCommunity', { n: clock.count }) : t('clock.sourceMine', { n: clock.count })}
            </p>
            {clock.count < 3 && <p className="muted tiny">{t('clock.few')}</p>}
            {clock.source === 'mine' && <p className="muted tiny">{t('clock.sourceMineNote')}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
