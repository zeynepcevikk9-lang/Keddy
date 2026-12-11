import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { Header } from '../components/Header';
import { PawIcon } from '../components/Icons';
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

export function Medal({ tier, size = 40 }: { tier: string | null; size?: number }) {
  const fill = tier === 'gold' ? '#FFD36E' : tier === 'silver' ? '#DCDDEB' : tier === 'bronze' ? '#E7A77A' : 'none';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={`medal ${tier ?? 'none'}`}>
      <circle cx="20" cy="20" r="17" fill={fill} fillOpacity={tier ? 1 : 0} stroke={tier ? fill : '#D9C6D2'} strokeWidth="2" strokeDasharray={tier ? undefined : '4 4'} />
      <g fill={tier ? '#4A3048' : '#D9C6D2'}>
        <ellipse cx="20" cy="24" rx="5" ry="4.2" />
        <circle cx="13.5" cy="18" r="2" />
        <circle cx="17.5" cy="13.8" r="2" />
        <circle cx="22.5" cy="13.8" r="2" />
        <circle cx="26.5" cy="18" r="2" />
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
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3" /></svg>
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
      <h1>{t('tasks.title')}</h1>
      <p className="muted small intro">{t('tasks.intro')}</p>

      <section className="tasks-card">
        <div className="streak">
          <span className="streak-icon"><PawIcon size={20} /></span>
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
