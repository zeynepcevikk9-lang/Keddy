import { useT } from '../i18n';
import { CardsIcon, CompassIcon, PawIcon, PinIcon, UserIcon } from './Icons';

export function NavBar({ active }: { active: string }) {
  const t = useT();
  const items = [
    { id: 'explore', label: t('nav.explore'), Icon: CompassIcon },
    { id: 'map', label: t('nav.map'), Icon: PinIcon },
    { id: 'collection', label: t('nav.collection'), Icon: CardsIcon },
    { id: 'tasks', label: t('nav.tasks'), Icon: PawIcon },
    { id: 'profile', label: t('nav.profile'), Icon: UserIcon },
  ];
  const current = active === 'cat' ? 'collection' : active === 'notifications' || active === 'wrapped' || active === 'help' ? 'profile' : active;
  return (
    <nav className="navbar" aria-label="Keddy">
      {items.map(({ id, label, Icon }) => (
        <a key={id} href={`#/${id}`} className={current === id ? 'active' : ''} aria-current={current === id ? 'page' : undefined}>
          <span className="nav-icon"><Icon size={22} /></span>
          <span className="nav-label">{label}</span>
        </a>
      ))}
    </nav>
  );
}
