import { Tabbar, TabbarLink, ToolbarPane } from 'konsta/react';
import { useApp } from '../AppContext';
import { useT } from '../i18n';
import { badgeText } from '../lib/follows';
import { goMapHome } from '../lib/mapHome';
import './follow.css';
import { CameraIcon, CardsIcon, CompassIcon, PinIcon, UserIcon } from './Icons';

/** Alt menü: Konsta UI iOS "cam" sekme çubuğu + sağda yuvarlak yakala düğmesi. */
export function NavBar({ active }: { active: string }) {
  const t = useT();
  const { follows } = useApp();
  // Takip edilen kedilerden haber varsa Koleksiyon sekmesinde sayı rozeti.
  const badge = badgeText(follows);
  // Ortadaki yakala sekmesi küçük, düz koyu bir daire. Görevler haritadaki pati düğmesinden ve profilden açılır.
  const items = [
    { id: 'map', label: t('nav.map'), Icon: PinIcon },
    { id: 'explore', label: t('nav.explore'), Icon: CompassIcon },
    { id: 'catch', label: t('nav.catch'), Icon: CameraIcon },
    { id: 'collection', label: t('nav.collection'), Icon: CardsIcon },
    { id: 'profile', label: t('nav.profile'), Icon: UserIcon },
  ];
  const current = active === 'cat' ? 'collection' : active === '' ? 'map' : active === 'tasks' || active === 'levels' ? 'profile' : active;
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
                linkProps={{ href: id === 'collection' && badge ? '#/collection/following' : `#/${id}`, 'aria-current': current === id ? 'page' : undefined, onClick: id === 'map' ? goMapHome : undefined }}
                icon={
                  id === 'catch' ? (
                    <span className="tab-catch-btn"><Icon size={22} /></span>
                  ) : id === 'collection' && badge ? (
                    <span className="tab-icon-wrap">
                      <Icon size={22} />
                      <span className="tab-badge" aria-label={t('follow.navBadge', { n: badge })}>{badge}</span>
                    </span>
                  ) : (
                    <Icon size={22} />
                  )
                }
                label={label}
              />
            ))}
          </ToolbarPane>
        </Tabbar>
      </div>
    </>
  );
}
