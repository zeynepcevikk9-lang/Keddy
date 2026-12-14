import { Tabbar, TabbarLink, ToolbarPane } from 'konsta/react';
import { useT } from '../i18n';
import { CameraIcon, CardsIcon, CompassIcon, PawIcon, PinIcon } from './Icons';

/** Alt menü: Konsta UI iOS "cam" sekme çubuğu + sağda yuvarlak yakala düğmesi. */
export function NavBar({ active }: { active: string }) {
  const t = useT();
  // Pokémon GO gibi: ortada büyük yuvarlak yakala düğmesi; profil haritadaki oyuncu rozetinden ve başlıktan açılır.
  const items = [
    { id: 'map', label: t('nav.map'), Icon: PinIcon },
    { id: 'explore', label: t('nav.explore'), Icon: CompassIcon },
    { id: 'catch', label: t('nav.catch'), Icon: CameraIcon },
    { id: 'collection', label: t('nav.collection'), Icon: CardsIcon },
    { id: 'tasks', label: t('nav.tasks'), Icon: PawIcon },
  ];
  const current = active === 'cat' ? 'collection' : active === '' ? 'map' : active;
  return (
    <>
      <div className="k-tabbar-wrap">
        <Tabbar labels icons aria-label="Keddy">
          <ToolbarPane>
            {items.map(({ id, label, Icon }) => (
              <TabbarLink
                key={id}
                className={id === 'catch' ? 'tab-catch' : undefined}
                active={current === id}
                linkProps={{ href: `#/${id}`, 'aria-current': current === id ? 'page' : undefined }}
                icon={id === 'catch' ? <span className="tab-catch-btn"><Icon size={30} /></span> : <Icon size={24} />}
                label={label}
              />
            ))}
          </ToolbarPane>
        </Tabbar>
      </div>
    </>
  );
}
