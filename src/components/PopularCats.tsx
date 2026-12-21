import { useEffect, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { MONTH_DAYS, type PopularCat, WEEK_DAYS } from '../lib/popular';
import { CatSilhouette } from './Art';
import './popular.css';

type Ranked = { cat: Cat; p: PopularCat };
type State = { week: Ranked[]; month: Ranked | null } | null;

const ChatIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.1-4.2A8.5 8.5 0 1 1 20.5 12z" />
  </svg>
);
const CrownIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.8 10.2a1 1 0 0 1-1 .8H5.8a1 1 0 0 1-1-.8z" />
  </svg>
);

/** Sunucudan (ya da yerelde cihazdan) haftanın ve ayın popüler kedilerini getirir. Sunucu desteklemiyorsa null. */
function usePopular(): State | undefined {
  const { cats } = useApp();
  const [state, setState] = useState<State | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const known = new Map(cats.map((c) => [c.id, c]));
    const withCats = async (list: PopularCat[]) => {
      const out: Ranked[] = [];
      for (const p of list) {
        const cat = known.get(p.catId) ?? (await store.getCat(p.catId).catch(() => null));
        if (cat) out.push({ cat, p });
      }
      return out;
    };
    Promise.all([store.popularCats(WEEK_DAYS, 6), store.popularCats(MONTH_DAYS, 1)])
      .then(async ([week, month]) => {
        if (!week || !month) return alive && setState(null);
        const w = await withCats(week.filter((p) => p.comments > 0));
        const m = await withCats(month);
        if (alive) setState({ week: w, month: m[0] ?? null });
      })
      .catch(() => alive && setState(null));
    return () => {
      alive = false;
    };
  }, [cats]);
  return state;
}

function CatOfMonth({ cat, p }: Ranked) {
  const t = useT();
  const photo = usePhoto(cat.photoPath);
  const stats = [
    p.comments > 0 && t('popular.comments', { n: p.comments }),
    p.likes > 0 && t('popular.likes', { n: p.likes }),
    p.sightings > 0 && t('popular.sightings', { n: p.sightings }),
  ].filter(Boolean);
  return (
    <a className="pop-month" href={`#/cat/${cat.id}`}>
      <div className={`pop-month-photo ${!photo && cat.photoPath ? 'skeleton' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
        {!photo && !cat.photoPath && <CatSilhouette size={64} />}
      </div>
      <div className="pop-month-ribbon">
        <CrownIcon size={16} /> {t('popular.monthBadge')}
      </div>
      <div className="pop-month-text">
        <div className="pop-month-name">{cat.name}</div>
        <div className="pop-month-sub">{cat.area}</div>
        {stats.length > 0 && <div className="pop-month-stats">{stats.join(' · ')}</div>}
      </div>
    </a>
  );
}

function TalkedCat({ cat, p, rank }: Ranked & { rank: number }) {
  const t = useT();
  const photo = usePhoto(cat.photoPath);
  return (
    <a className="pop-week" href={`#/cat/${cat.id}`}>
      <div className={`pop-week-photo ${!photo && cat.photoPath ? 'skeleton' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
        {!photo && !cat.photoPath && <CatSilhouette size={40} />}
        <span className={`pop-rank r${rank}`}>{rank}</span>
      </div>
      <div className="pop-week-name">{cat.name}</div>
      <div className="pop-week-sub">
        <ChatIcon /> {t('popular.comments', { n: p.comments })}
        {p.people > 1 && <> · {t('popular.people', { n: p.people })}</>}
      </div>
    </a>
  );
}

/** Keşfet ana sayfasında: "Ayın popüler kedisi" ve "Haftanın konuşulan kedileri". */
export function PopularCats() {
  const t = useT();
  const data = usePopular();
  if (data === null) return null; // sunucuda 0012 yok
  return (
    <section className="section pop" aria-labelledby="pop-title">
      <div className="section-head">
        <h2 id="pop-title">{t('popular.monthTitle')}</h2>
      </div>
      {data === undefined ? (
        <div className="pop-month skeleton" aria-hidden="true" />
      ) : data.month ? (
        <CatOfMonth {...data.month} />
      ) : (
        <p className="pop-empty">{t('popular.monthEmpty')}</p>
      )}

      <div className="section-head pop-week-head">
        <h2>{t('popular.weekTitle')}</h2>
      </div>
      <p className="section-sub">{t('popular.weekSub')}</p>
      {data === undefined ? null : data.week.length ? (
        <div className="hscroll">
          {data.week.map((r, i) => (
            <TalkedCat key={r.cat.id} {...r} rank={i + 1} />
          ))}
        </div>
      ) : (
        <p className="pop-empty">{t('popular.weekEmpty')}</p>
      )}
    </section>
  );
}
