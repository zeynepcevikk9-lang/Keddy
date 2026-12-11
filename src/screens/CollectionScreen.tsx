import { useMemo } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { Header } from '../components/Header';
import type { Cat, Sighting } from '../data/types';
import { type TKey, useT } from '../i18n';
import { BOND_KEYS, bondLevel } from '../lib/levels';

function Ring({ mine, total }: { mine: number; total: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = total ? mine / total : 0;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`${mine}/${total}`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="#2A3160" strokeWidth="6" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="#FFB547" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" fontSize="14" fill="#F6EEDC" fontFamily="Inter" fontWeight="600">{mine}/{total}</text>
    </svg>
  );
}

function Tile({ cat, sightings, nickname }: { cat: Cat; sightings: Sighting[]; nickname?: string }) {
  const t = useT();
  const latest = sightings[0];
  const url = usePhoto(latest?.photoPath ?? cat.photoPath);
  const lvl = bondLevel(sightings);
  return (
    <a className="tile" href={`#/cat/${cat.id}`}>
      <div className="tile-photo" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <div className="tile-body">
        <div className="tile-name">{(lvl >= 2 && nickname) || cat.name}</div>
        <div className="muted small">{lvl > 0 ? t(`bond.${BOND_KEYS[lvl - 1]}` as TKey) : ''}</div>
      </div>
    </a>
  );
}

export function CollectionScreen() {
  const t = useT();
  const { cats, sightings, nicknames } = useApp();

  const byCat = useMemo(() => {
    const m = new Map<string, Sighting[]>();
    for (const s of sightings) m.set(s.catId, [...(m.get(s.catId) ?? []), s]);
    for (const list of m.values()) list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return m;
  }, [sightings]);

  const groups = useMemo(() => {
    const m = new Map<string, { mine: Cat[]; total: number }>();
    for (const c of cats) {
      const key = c.area || '—';
      const g = m.get(key) ?? { mine: [], total: 0 };
      g.total++;
      if (byCat.has(c.id)) g.mine.push(c);
      m.set(key, g);
    }
    return [...m.entries()].filter(([, g]) => g.mine.length > 0).sort((a, b) => b[1].mine.length - a[1].mine.length);
  }, [cats, byCat]);

  return (
    <div className="page">
      <Header />
      <h1>{t('collection.title')}</h1>
      <p className="muted">{t('collection.cats', { n: byCat.size })}</p>
      {groups.length === 0 && (
        <div className="panel">
          <p>{t('collection.empty')}</p>
          <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
        </div>
      )}
      {groups.map(([area, g]) => (
        <section key={area} className="area">
          <div className="area-head">
            <Ring mine={g.mine.length} total={g.total} />
            <h2>{area}</h2>
          </div>
          <div className="grid">
            {g.mine.map((c) => (
              <Tile key={c.id} cat={c} sightings={byCat.get(c.id)!} nickname={nicknames[c.id]} />
            ))}
            {Array.from({ length: Math.min(g.total - g.mine.length, 6) }).map((_, i) => (
              <div key={`l${i}`} className="tile locked" aria-hidden="true">
                <div className="tile-photo">?</div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
