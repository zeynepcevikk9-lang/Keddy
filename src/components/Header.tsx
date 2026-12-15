import { useContext, useMemo } from 'react';
import { useApp } from '../AppContext';
import { LangContext, useT } from '../i18n';
import { Wordmark } from './Logo';
import { HeartPlusIcon, UserIcon } from './Icons';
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
  const { lang, setLang } = useContext(LangContext);
  return (
    <header className="topbar">
      <a href="#/map" className="brandrow">
        <Wordmark size={24} />
      </a>
      <div className="topbar-end">
        <button
          className="chip chip-lang"
          onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
          aria-label={t('lang.switch')}
          title={t('lang.switch')}
        >
          <span className={lang === 'tr' ? 'on' : ''}>TR</span>
          <span className={lang === 'en' ? 'on' : ''}>EN</span>
        </button>
        <a href="#/help" className="iconbtn iconbtn-head" aria-label={t('help.short')} title={t('help.short')}>
          <HeartPlusIcon />
        </a>
        <a href="#/profile" className="chip chip-level chip-profile" aria-label={t('nav.profile')}>
          <UserIcon size={16} />
          <span>{t('level.short', { n: userLevelNumber(xp) })}</span>
        </a>
      </div>
    </header>
  );
}
