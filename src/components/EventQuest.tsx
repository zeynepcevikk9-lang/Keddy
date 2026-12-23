import { useContext, useMemo } from 'react';
import { useApp } from '../AppContext';
import { useToday } from '../hooks';
import { LangContext, type TKey, useT } from '../i18n';
import { daysLeft, earnedEvents, eventForDay, eventProgress, type EventTheme, hoodForDay, hoodName, type KeddyEvent } from '../lib/events';
import { CAT_VIEWBOX, catShape } from '../lib/logo';
import './events.css';

/** Pulun rengi ve küçük süsü temaya göre değişir; ortada hep Keddy kedisi durur. */
const MARK: Record<EventTheme, { tone: string; art: string }> = {
  hood: { tone: '#3D5490', art: 'M9 21v-7l5-4 5 4v7zM37 21v-9l5-4 5 4v9z' },
  weekend: { tone: '#4F6BA8', art: 'M8 45q5-4 10 0t10 0 10 0 10 0' },
  newyear: { tone: '#26304A', art: 'M14 9v8M10 13h8M11.2 10.2l5.6 5.6M16.8 10.2l-5.6 5.6M42 16v6M39 19h6' },
  catday: { tone: '#BF5A48', art: 'M44 12c-2-4-7-2-5 2 1 2 3 3 5 5 2-2 4-3 5-5 2-4-3-6-5-2' },
  tulip: { tone: '#BF5A48', art: 'M12 9l3 4 3-4 3 4c1 5-2 8-6 8s-7-3-6-8zM15 21v7' },
  intlcatday: { tone: '#D2A044', art: 'M44 12c-2-4-7-2-5 2 1 2 3 3 5 5 2-2 4-3 5-5 2-4-3-6-5-2' },
  animals: { tone: '#3D5490', art: 'M44 12c-2-4-7-2-5 2 1 2 3 3 5 5 2-2 4-3 5-5 2-4-3-6-5-2' },
};

export function EventStamp({ e, on, size = 56 }: { e: KeddyEvent; on: boolean; size?: number }) {
  const { tone, art } = MARK[e.theme];
  const [y, m, d] = e.from.split('-');
  return (
    <svg className={`ev-stamp${on ? ' on' : ''}`} viewBox="0 0 56 68" width={size} height={(size * 68) / 56} aria-hidden="true">
      <rect x="2" y="2" width="52" height="64" rx="2" fill="#fff" stroke={on ? tone : '#B9B3A8'} strokeWidth="2.4" strokeDasharray="0.1 4.6" strokeLinecap="round" />
      <rect x="6" y="6" width="44" height="46" fill={on ? tone : '#F3EDE3'} />
      <svg x="15" y="15" width="26" height="34" viewBox={CAT_VIEWBOX} dangerouslySetInnerHTML={{ __html: catShape(on ? '#FFFFFF' : '#B9B3A8', on ? tone : '#F3EDE3') }} />
      <path d={art} fill="none" stroke={on ? '#fff' : '#B9B3A8'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="28" y="61" textAnchor="middle" fontSize="7.5" fontWeight="600" fill={on ? tone : '#6B7284'} fontFamily="DM Sans Variable, DM Sans, system-ui, sans-serif">
        {e.stop ? hoodName(e) : `${d}.${m}.${y}`}
      </text>
    </svg>
  );
}

/** Bir görevin satırı: solda pul, sağda ne yapılacağı ve ilerleme. */
function QuestNow({ e, today }: { e: KeddyEvent; today: string }) {
  const t = useT();
  const { cats, sightings } = useApp();
  const progress = useMemo(() => eventProgress(e, sightings, cats), [e, sightings, cats]);
  const done = progress >= e.target;
  const left = daysLeft(e, today);
  const title = e.quest === 'cats' && e.target === 1 ? t('event.q.oneCat') : t(`event.q.${e.quest}` as TKey, { n: e.target, hood: hoodName(e) });
  return (
    <div className="ev-now">
      <EventStamp e={e} on={done} />
      <div className="grow">
        <div className="ev-kicker">
          <span>{t(`event.${e.theme}` as TKey)}</span>
          {!done && <span className="muted">{left === 1 ? t('event.lastDay') : t('event.daysLeft', { n: left })}</span>}
        </div>
        <h2>{title}</h2>
        {e.target > 1 && !done && (
          <div className="ev-steps" role="img" aria-label={`${progress}/${e.target}`}>
            {Array.from({ length: e.target }, (_, i) => (
              <span key={i} className={i < progress ? 'on' : ''} />
            ))}
          </div>
        )}
        <p className="muted small">{t(done ? 'event.got' : 'event.reward')}</p>
        {e.stop && !done && <a className="linkbtn small" href={`#/map/${e.stop}`}>{t('passport.go')}</a>}
      </div>
    </div>
  );
}

/** Görevler ekranında: haftanın semti, varsa hafta sonu / özel gün görevi ve kazanılmış pullar. */
export function EventQuest() {
  const t = useT();
  const { lang } = useContext(LangContext);
  const { cats, sightings } = useApp();
  const today = useToday();
  const now = useMemo(() => [hoodForDay(today), eventForDay(today)].filter((e): e is KeddyEvent => !!e), [today]);
  const past = useMemo(() => earnedEvents(sightings, cats).filter((e) => !now.some((x) => x.key === e.key)), [sightings, cats, now]);
  const label = (e: KeddyEvent) => {
    const [y, m, d] = e.from.split('-').map(Number);
    const date = new Date(y, m - 1, d).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return [t(`event.${e.theme}` as TKey), hoodName(e), date].filter(Boolean).join(', ');
  };
  return (
    <section className="tasks-card ev-card">
      {now.map((e) => (
        <QuestNow key={e.key} e={e} today={today} />
      ))}
      {past.length > 0 && (
        <div className="ev-past">
          <h3>{t('event.stamps')}</h3>
          <ul className="ev-row">
            {past.map((e) => (
              <li key={e.key} role="img" aria-label={label(e)} title={label(e)}>
                <EventStamp e={e} on size={44} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
