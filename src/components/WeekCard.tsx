import { useMemo } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { useToday } from '../hooks';
import { useT } from '../i18n';
import { type WeekMoment, weekMoments } from '../lib/weekMoments';
import { computeWrapped, periodFor } from '../lib/wrapped';
import { ChevronIcon } from './Icons';
import './week.css';

/** Son yedi günün seçilmiş anları; gün değişince yenilenir. */
export function useWeekMoments(): WeekMoment[] {
  const { sightings } = useApp();
  const today = useToday();
  return useMemo(() => {
    const p = periodFor('week', new Date());
    return weekMoments(sightings, p.start, p.end);
  }, [sightings, today]);
}

function Thumb({ path }: { path: string }) {
  const url = usePhoto(path, true);
  return <span className="week-thumb" style={url ? { backgroundImage: `url(${url})` } : undefined} />;
}

/** Keşfet'teki tek satırlık giriş: bu hafta fotoğraf yoksa hiç görünmez. */
export function WeekCard() {
  const t = useT();
  const { cats, sightings, session } = useApp();
  const moments = useWeekMoments();
  const w = useMemo(() => computeWrapped(sightings, cats, session.userId, periodFor('week', new Date())), [sightings, cats, session.userId]);
  if (moments.length === 0) return null;
  return (
    <a className="week-card" href="#/wrapped/week">
      <span className="week-thumbs" aria-hidden="true">
        {moments.slice(-3).map((m) => (
          <Thumb key={m.sightingId} path={m.photoPath} />
        ))}
      </span>
      <span className="grow">
        <strong>{t('week.title')}</strong>
        <span className="muted small">{t('week.line', { cats: w.cats, areas: Math.max(1, w.areas) })}</span>
      </span>
      <ChevronIcon size={18} />
    </a>
  );
}
