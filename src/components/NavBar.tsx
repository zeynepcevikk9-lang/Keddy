import { useT } from '../i18n';
import { CardsIcon, HelpIcon, PawIcon, PinIcon, UserIcon } from './Icons';

export function NavBar({ active }: { active: string }) {
  const t = useT();
  const items = [
    { id: 'map', label: t('nav.map'), Icon: PinIcon },
    { id: 'collection', label: t('nav.collection'), Icon: CardsIcon },
    { id: 'tasks', label: t('nav.tasks'), Icon: PawIcon },
    { id: 'help', label: t('nav.help'), Icon: HelpIcon },
    { id: 'profile', label: t('nav.profile'), Icon: UserIcon },
  ];
  const current = active === 'cat' ? 'collection' : active === 'notifications' || active === 'wrapped' ? 'profile' : active;
  return (
    <nav className="navbar" aria-label="Catstanbul">
      {items.map(({ id, label, Icon }) => (
        <a key={id} href={`#/${id}`} className={current === id ? 'active' : ''} aria-current={current === id ? 'page' : undefined}>
          <Icon />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
