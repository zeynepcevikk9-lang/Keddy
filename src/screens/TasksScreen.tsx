import { useContext, useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { Header } from '../components/Header';
import { PageHero } from '../components/Scene';
import { StreakPaw } from '../components/CatDetails';
import { SimitIcon } from '../components/Icons';
import { EventQuest } from '../components/EventQuest';
import { WeekBoard } from '../components/WeekBoard';
import { NotifyPrompt } from '../components/NotifyPrompt';
import { PARTNER_REWARDS } from '../data/rewards';
import { useDailyTasks } from '../hooks';
import { LangContext, type TKey, useT } from '../i18n';
import { passport, type Stamp } from '../lib/passport';
import { type AreaCollection, AREA_TIERS, areaCollections } from '../lib/tasks';
import { PostcardFront } from '../components/Postcard';
import { allPostcards, type PostcardProgress } from '../lib/postcards';

/** Kartpostal yolu: açılmaya en yakın (başlanmış, henüz açılmamış) üç ilçe ve eksik anları. */
function PostcardTrail({ cards }: { cards: PostcardProgress[] }) {
  const t = useT();
  const going = cards
    .filter((c) => c.started && !c.unlocked)
    .sort((a, b) => b.done / b.total - a.done / a.total || a.district.name.localeCompare(b.district.name, 'tr'))
    .slice(0, 3);
  return (
    <section className="tasks-card pc-trail">
      <div className="passport-head">
        <h2>{t('pc.tasksTitle')}</h2>
        <span className="chip chip-static chip-count-lg">{t('pc.count', { n: cards.filter((c) => c.unlocked).length, total: cards.length })}</span>
      </div>
      <p className="muted small">{going.length ? t('pc.tasksIntro') : t('pc.tasksEmpty')}</p>
      {going.map((c) => (
        <a key={c.district.id} className="pc-trail-item" href={`#/collection/postcards/${c.district.id}`}>
          <PostcardFront p={c} />
          <span className="grow">
            <strong>{c.district.name}</strong>
            <span className="muted small">
              {c.needsAnotherDay ? t('pc.needDay') : t('pc.tasksMissing', { n: c.total - c.done })}
            </span>
          </span>
        </a>
      ))}
      <a className="linkbtn small" href="#/collection/postcards">{t('pc.tasksAll')}</a>
    </section>
  );
}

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
  const tone = tier === 'gold' ? '#98402B' : tier === 'silver' ? '#64727A' : tier === 'bronze' ? '#8A6440' : '#B8AE9E';
  const bg = tier === 'gold' ? '#EFDCCF' : tier === 'silver' ? '#DFE2E1' : tier === 'bronze' ? '#F1E8DC' : 'none';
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

/** Pasaport pulu: tırtıklı kenar, ortada İznik yıldızı, altta semt adı. */
function StampArt({ on, name }: { on: boolean; name: string }) {
  const tone = on ? '#35261F' : '#B8AE9E';
  return (
    <svg viewBox="0 0 80 96" className={`stamp-art ${on ? 'on' : ''}`} aria-hidden="true">
      <path
        d="M4 4h72v88H4z"
        fill={on ? '#EBE3D6' : '#F8F2E7'}
        stroke={tone}
        strokeWidth="1.4"
        strokeDasharray={on ? '0.1 6' : '3 3'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="10" y="10" width="60" height="76" rx="3" fill="none" stroke={tone} strokeOpacity={on ? 0.5 : 0.35} />
      <g fill="none" stroke={tone} strokeWidth="1.6" strokeLinejoin="round" opacity={on ? 1 : 0.5}>
        <rect x="30" y="26" width="20" height="20" />
        <rect x="30" y="26" width="20" height="20" transform="rotate(45 40 36)" />
        <circle cx="40" cy="36" r="4" />
      </g>
      <text x="40" y="72" textAnchor="middle" fontSize={name.length > 9 ? 9 : 10.5} fontWeight="600" fill={tone} fontFamily="DM Sans, system-ui, sans-serif">
        {name}
      </text>
      {on && <circle cx="62" cy="18" r="11" fill="none" stroke="#98402B" strokeOpacity=".55" strokeWidth="1.3" strokeDasharray="2 2" />}
    </svg>
  );
}

function Passport({ stamps }: { stamps: Stamp[] }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const [open, setOpen] = useState<string | null>(null);
  const got = stamps.filter((s) => s.cats > 0).length;
  const current = stamps.find((s) => s.stop.id === open);
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
  return (
    <section className="passport">
      <div className="passport-head">
        <h2>{t('passport.title')}</h2>
        <span className="chip chip-static chip-count-lg">{t('passport.count', { n: got, total: stamps.length })}</span>
      </div>
      <p className="muted small intro">{t('passport.intro')}</p>
      <div className="stamp-grid">
        {stamps.map((s) => (
          <button
            key={s.stop.id}
            className={`stamp ${s.cats > 0 ? 'on' : ''} ${open === s.stop.id ? 'open' : ''}`}
            aria-label={s.stop.name}
            aria-expanded={open === s.stop.id}
            onClick={() => setOpen(open === s.stop.id ? null : s.stop.id)}
          >
            <StampArt on={s.cats > 0} name={s.stop.name} />
          </button>
        ))}
      </div>
      {current && (
        <div className="stamp-note" aria-live="polite">
          <div className="stamp-note-head">
            <strong>{current.stop.name}</strong>
            <span className="muted small">
              {current.earnedAt ? t('passport.stamped', { n: current.cats, date: fmt(current.earnedAt) }) : t('passport.empty')}
            </span>
          </div>
          <p>{current.stop.note[lang]}</p>
          <a className="btn btn-ghost btn-small" href={`#/map/${current.stop.id}`}>{t('passport.go')}</a>
        </div>
      )}
      {got === stamps.length && <p className="all-done">{t('passport.done')}</p>}
    </section>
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
  const stamps = useMemo(() => passport(cats, sightings), [cats, sightings]);
  const postcards = useMemo(() => allPostcards(sightings), [sightings]);

  return (
    <div className="page tasks">
      <Header />
      <PageHero title={t('tasks.title')} seed={0} />
      <p className="muted small intro">{t('tasks.intro')}</p>

      <section className="tasks-card">
        <div className="streak">
          <span className="streak-icon"><StreakPaw days={streak} size={26} /></span>
          <span className="grow">
            {streak > 0 ? t('tasks.streak', { n: streak }) : t('tasks.streakNone')}
            <span className="streak-hint">{t('tasks.streakHint')}</span>
          </span>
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

      <EventQuest />

      <WeekBoard />

      <NotifyPrompt />

      <PostcardTrail cards={postcards} />

      <Passport stamps={stamps} />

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
