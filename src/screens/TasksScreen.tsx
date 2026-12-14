import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { Header } from '../components/Header';
import { SkylineLine } from '../components/Art';
import { SimitIcon, TeaIcon } from '../components/Icons';
import { PARTNER_REWARDS } from '../data/rewards';
import { useDailyTasks } from '../hooks';
import { type TKey, useT } from '../i18n';
import { type AreaCollection, AREA_TIERS, areaCollections } from '../lib/tasks';

function Check({ done }: { done: boolean }) {
  return (
    <span className={`task-check ${done ? 'done' : ''}`} aria-hidden="true">
      {done && (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      )}
    </span>
  );
}

/** Mahalle rozeti: İznik çinisinden sekiz köşeli yıldız; renk seviyeyi gösterir. */
export function Medal({ tier, size = 40 }: { tier: string | null; size?: number }) {
  const tone = tier === 'gold' ? '#B0823A' : tier === 'silver' ? '#8A97A6' : tier === 'bronze' ? '#2F5D9E' : '#9FB3CF';
  const bg = tier === 'gold' ? '#F4EDDF' : tier === 'silver' ? '#EEF0F2' : tier === 'bronze' ? '#E5EDF3' : 'none';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={`medal ${tier ?? 'none'}`}>
      <rect x="1" y="1" width="38" height="38" rx="11" fill={bg} stroke={tier ? 'none' : tone} strokeDasharray={tier ? undefined : '3 3'} />
      <g fill="none" stroke={tone} strokeWidth="1.6" strokeLinejoin="round">
        <rect x="12" y="12" width="16" height="16" />
        <rect x="12" y="12" width="16" height="16" transform="rotate(45 20 20)" />
        <circle cx="20" cy="20" r="3.2" />
      </g>
    </svg>
  );
}

function AreaCard({ a }: { a: AreaCollection }) {
  const t = useT();
  const partner = PARTNER_REWARDS[a.key];
  const goal = AREA_TIERS[AREA_TIERS.length - 1].need;
  return (
    <section className="area-card">
      <div className="area-card-head">
        <Medal tier={a.tier} />
        <div className="grow">
          <div className="area-card-name">{a.name}</div>
          <div className="muted small">
            {a.tier ? `${t(`tier.${a.tier}` as TKey)} · ` : ''}
            {a.next ? t('tasks.nextTier', { n: a.next.need - a.mine, tier: t(`tier.${a.next.key}` as TKey) }) : t('tasks.maxTier')}
          </div>
        </div>
        <span className="chip chip-static chip-count-lg">{a.mine}/{a.total}</span>
      </div>
      <div className="tier-track" aria-hidden="true">
        <div className="tier-fill" style={{ width: `${Math.min(100, (a.mine / goal) * 100)}%` }} />
        {AREA_TIERS.map((tr) => (
          <span key={tr.key} className={`tier-dot ${a.mine >= tr.need ? 'on' : ''}`} style={{ left: `${(tr.need / goal) * 100}%` }}>
            {tr.need}
          </span>
        ))}
      </div>
      <div className={`reward ${a.rewardUnlocked ? 'reward-on' : ''}`}>
        <SimitIcon size={26} />
        <span className="grow">
          {a.rewardUnlocked
            ? partner
              ? `${t('reward.coffee', { area: a.name })} · ${partner.cafe}`
              : t('reward.coffee', { area: a.name })
            : t('reward.coffeeLocked', { area: a.name })}
        </span>
        {!partner && <span className="soon">{t('collection.soon')}</span>}
      </div>
    </section>
  );
}

export function TasksScreen() {
  const t = useT();
  const { cats, sightings } = useApp();
  const { tasks, streak } = useDailyTasks();
  const doneCount = tasks.filter((x) => x.done).length;
  const areas = useMemo(() => {
    const seen = new Set(sightings.map((s) => s.catId));
    return areaCollections(cats, seen).filter((a) => a.mine > 0);
  }, [cats, sightings]);

  return (
    <div className="page tasks">
      <Header />
      <SkylineLine />
      <h1>{t('tasks.title')}</h1>
      <p className="muted small intro">{t('tasks.intro')}</p>

      <section className="tasks-card">
        <div className="streak">
          <span className="streak-icon"><TeaIcon size={24} /></span>
          <span>{streak > 0 ? t('tasks.streak', { n: streak }) : t('tasks.streakNone')}</span>
          <span className="chip chip-static chip-count-lg">{doneCount}/{tasks.length}</span>
        </div>
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className={task.done ? 'done' : ''}>
              <Check done={task.done} />
              <span className="grow">{t(`tasks.${task.id}` as TKey)}</span>
              <span className="task-progress">{task.done ? t('tasks.done') : `${task.progress}/${task.target}`}</span>
            </li>
          ))}
        </ul>
        {doneCount === tasks.length && <p className="all-done">{t('tasks.allDone')}</p>}
        <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
      </section>

      <h2>{t('tasks.collections')}</h2>
      <p className="muted small intro">{t('tasks.collectionsIntro')}</p>
      {areas.length === 0 ? (
        <p className="muted small empty-areas">{t('tasks.collectionsEmpty')}</p>
      ) : (
        areas.map((a) => <AreaCard key={a.key} a={a} />)
      )}
      <p className="muted tiny">{t('reward.soonNote')}</p>
    </div>
  );
}
