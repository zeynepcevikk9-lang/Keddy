import { useMemo } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { CatSilhouette } from '../components/Art';
import { Header, useXp } from '../components/Header';
import type { Cat, Sighting } from '../data/types';
import { type TKey, useT } from '../i18n';
import { Medal } from './TasksScreen';
import { areaCollections, normalizeArea } from '../lib/tasks';
import { BOND_KEYS, bondLevel, userLevelNumber, xpForLevel } from '../lib/levels';

function Ring({ mine, total, size = 64 }: { mine: number; total: number; size?: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = total ? mine / total : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${mine}/${total}`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="#F6E2D6" strokeWidth="7" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="#FFB98A" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" fontSize="14" fill="#3D3352" fontFamily="Nunito" fontWeight="600">{mine}/{total}</text>
    </svg>
  );
}

function Tile({ cat, sightings, nickname }: { cat: Cat; sightings: Sighting[]; nickname?: string }) {
  const t = useT();
  const url = usePhoto(sightings[0]?.photoPath ?? cat.photoPath);
  const lvl = bondLevel(sightings);
  return (
    <a className={`tile ${lvl >= 6 ? 'gold' : ''}`} href={`#/cat/${cat.id}`}>
      <div className="tile-photo" style={url ? { backgroundImage: `url(${url})` } : undefined}>
        {!url && <CatSilhouette size={30} body="#FFB98A" eyes="#4A3B63" />}
      </div>
      <div className="tile-name">{(lvl >= 2 && nickname) || cat.name}</div>
      <div className="tile-sub">{lvl > 0 ? t(`bond.${BOND_KEYS[lvl - 1]}` as TKey) : ''}</div>
    </a>
  );
}

export function CollectionScreen() {
  const t = useT();
  const { cats, sightings, nicknames } = useApp();
  const xp = useXp();
  const lvl = userLevelNumber(xp);
  const from = xpForLevel(lvl);
  const to = xpForLevel(lvl + 1);

  const byCat = useMemo(() => {
    const m = new Map<string, Sighting[]>();
    for (const s of sightings) m.set(s.catId, [...(m.get(s.catId) ?? []), s]);
    for (const list of m.values()) list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return m;
  }, [sightings]);

  const groups = useMemo(() => {
    const cols = areaCollections(cats, new Set(byCat.keys())).filter((a) => a.mine > 0);
    return cols.map((a) => {
      const all = cats.filter((c) => normalizeArea(c.area) === a.key);
      return { a, mine: all.filter((c) => byCat.has(c.id)), locked: all.filter((c) => !byCat.has(c.id)) };
    });
  }, [cats, byCat]);

  return (
    <div className="page collection">
      <Header />
      <h1>{t('collection.title')}</h1>

      <section className="level-card">
        <Ring mine={byCat.size} total={Math.max(byCat.size, cats.length)} />
        <div className="grow">
          <div className="level-title">{t('level.short', { n: lvl })}</div>
          <div className="muted small">{t('collection.levelTo', { n: lvl + 1, xp: to - xp })}</div>
          <div className="bar bar-dark">
            <div style={{ width: `${Math.max(4, ((xp - from) / (to - from)) * 100)}%` }} />
          </div>
        </div>
      </section>

      {groups.length === 0 && (
        <section className="empty-state">
          <div className="empty-art"><CatSilhouette size={90} /></div>
          <h2>{t('collection.emptyTitle')}</h2>
          <p className="muted">{t('collection.empty')}</p>
          <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
        </section>
      )}

      {groups.map(({ a, mine, locked }) => (
        <section key={a.key} className="area">
          <div className="area-head">
            <Medal tier={a.tier} size={32} />
            <h2>{a.name}</h2>
            <span className="chip chip-static chip-count-lg">{a.mine}/{a.total}</span>
          </div>
          <div className="grid">
            {mine.map((c) => (
              <Tile key={c.id} cat={c} sightings={byCat.get(c.id)!} nickname={nicknames[c.id]} />
            ))}
            {locked.slice(0, 9).map((c) => (
              <div key={c.id} className="tile locked">
                <div className="tile-q">?</div>
                <div className="tile-hint">{t('collection.locked', { area: a.name })}</div>
              </div>
            ))}
          </div>
          <a className="reward" href="#/tasks">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFB98A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="12" rx="2" /><path d="M12 8v12M4 12h16M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0" /></svg>
            <span className="grow">
              {a.next ? t('tasks.nextTier', { n: a.next.need - a.mine, tier: t(`tier.${a.next.key}` as TKey) }) : t('tasks.maxTier')}
            </span>
            <span className="soon">{t('nav.tasks')}</span>
          </a>
        </section>
      ))}
    </div>
  );
}
