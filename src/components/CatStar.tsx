import { useEffect, useMemo, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { MONTH_DAYS, type PopularCat, WEEK_DAYS } from '../lib/popular';
import { loadSeen, useSeen } from '../lib/lastSeen';
import { CatSilhouette } from './Art';
import { Ebru } from './CatCard';
import { ChevronIcon } from './Icons';
import './catstar.css';

type Star = { cat: Cat; p: PopularCat; of: 'week' | 'month' };

/** Haftanın ve ayın popüler kedileri; Keşfet açılmadan önce de çağrılır (App.tsx) ki kart geç gelmesin. */
export const loadPopular = () => loadSeen('popular', fetchPopular);
const fetchPopular = async () => {
  const [week, month] = await Promise.all([store.popularCats(WEEK_DAYS, 3), store.popularCats(MONTH_DAYS, 3)]);
  return { week: week ?? [], month: month ?? [] };
};

/** Haftanın en çok ilgi gören kedisi; o hafta kimse yoksa ayınki. Sunucu desteklemiyorsa (0012 yok) null. */
function useStar(): Star | null {
  const { cats } = useApp();
  const popular = useSeen('popular', fetchPopular);
  const [far, setFar] = useState<Star | null>(null);
  const list = useMemo(() => (popular ? [...popular.week.map((p) => ({ p, of: 'week' as const })), ...popular.month.map((p) => ({ p, of: 'month' as const }))] : []), [popular]);
  // Neredeyse her zaman kedi zaten listededir: ağ beklenmez.
  const near = useMemo(() => {
    const first = list[0];
    const cat = first && cats.find((c) => c.id === first.p.catId);
    return cat ? { cat, ...first } : null;
  }, [list, cats]);
  useEffect(() => {
    if (near || !list.length) return;
    let alive = true;
    (async () => {
      for (const x of list) {
        const cat = cats.find((c) => c.id === x.p.catId) ?? (await store.getCat(x.p.catId).catch(() => null));
        if (cat) return alive && setFar({ cat, ...x });
      }
    })();
    return () => {
      alive = false;
    };
  }, [near, list, cats]);
  return near ?? far;
}

/** Keşfet'in yıldızı: ebru çerçeveli tek kedi. Çektiysen kartına, çekmediysen haritadaki yerine gider. */
export function CatStar() {
  const t = useT();
  const star = useStar();
  const { sightings } = useApp();
  const photo = usePhoto(star?.cat.photoPath ?? null, true);
  if (!star) return null;
  const { cat, p, of } = star;
  const known = sightings.some((s) => s.catId === cat.id);
  const stats = [
    p.sightings > 0 && t('popular.sightings', { n: p.sightings }),
    p.comments > 0 && t('popular.comments', { n: p.comments }),
    p.likes > 0 && t('popular.likes', { n: p.likes }),
  ].filter(Boolean);
  return (
    <a className="cat-star" href={known ? `#/cat/${cat.id}` : `#/map/cat-${cat.id}`}>
      <span className="cat-star-frame" aria-hidden="true">
        <Ebru seedKey={cat.id} kind="legendary" coat={cat.coat ?? undefined} />
        <span className="cat-star-photo" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
          {!photo && <CatSilhouette size={48} />}
        </span>
      </span>
      <span className="grow">
        <small>{t(`home.star.${of}`)}</small>
        <strong>{cat.name}</strong>
        <span>{[cat.area, ...stats].filter(Boolean).join(' · ')}</span>
        <em>{t('home.star.meet')} <ChevronIcon size={16} /></em>
      </span>
    </a>
  );
}
