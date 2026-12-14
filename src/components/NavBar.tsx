import { Tabbar, TabbarLink, ToolbarPane } from 'konsta/react';
import { useT } from '../i18n';
import { CameraIcon, CardsIcon, CompassIcon, PawIcon, PinIcon, UserIcon } from './Icons';

/** Alt menü: Konsta UI iOS "cam" sekme çubuğu + sağda yuvarlak yakala düğmesi. */
export function NavBar({ active, fab = true }: { active: string; fab?: boolean }) {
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
    <>
      {fab && (
        <a className="catch-fab" href="#/catch" aria-label={t('map.catch')} title={t('map.catch')}>
          <CameraIcon size={26} />
        </a>
      )}
      <div className="k-tabbar-wrap">
        <Tabbar labels icons aria-label="Keddy">
          <ToolbarPane>
            {items.map(({ id, label, Icon }) => (
              <TabbarLink
                key={id}
                active={current === id}
                linkProps={{ href: `#/${id}`, 'aria-current': current === id ? 'page' : undefined }}
                icon={<Icon size={24} />}
                label={label}
              />
            ))}
          </ToolbarPane>
        </Tabbar>
      </div>
    </>
  );
}
