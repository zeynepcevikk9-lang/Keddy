import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { useT } from '../i18n';
import { totalXp, userLevelNumber } from '../lib/levels';

export function useXp() {
  const { cats, sightings, session } = useApp();
  return useMemo(() => {
    const discovered = new Set(cats.filter((c) => c.firstDiscovererId === session.userId).map((c) => c.id));
    return totalXp(sightings, discovered);
  }, [cats, sightings, session.userId]);
}

export function Header() {
  const t = useT();
  const xp = useXp();
  return (
    <header className="topbar">
      <a href="#/map" className="brandrow">
        <span className="brand">Catstanbul</span>
      </a>
      <a href="#/profile" className="chip chip-level">{t('level.short', { n: userLevelNumber(xp) })}</a>
    </header>
  );
}
