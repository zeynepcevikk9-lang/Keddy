import { useEffect, useState } from 'react';
import { useApp, usePhoto } from '../AppContext';
import { store } from '../data/store';
import type { Cat } from '../data/types';
import { useT } from '../i18n';
import { MONTH_DAYS, type PopularCat, WEEK_DAYS } from '../lib/popular';
import { CatSilhouette } from './Art';
import { Ebru } from './CatCard';
import { ChevronIcon } from './Icons';
import './catstar.css';

type Star = { cat: Cat; p: PopularCat; of: 'week' | 'month' };

/** Haftanın en çok ilgi gören kedisi; o hafta kimse yoksa ayınki. Sunucu desteklemiyorsa (0012 yok) null. */
function useStar(): Star | null {
  const { cats } = useApp();
  const [star, setStar] = useState<Star | null>(null);
  useEffect(() => {
    let alive = true;
    const first = async (days: number, of: Star['of']): Promise<Star | null> => {
      for (const p of (await store.popularCats(days, 3)) ?? []) {
        const cat = cats.find((c) => c.id === p.catId) ?? (await store.getCat(p.catId).catch(() => null));
        if (cat) return { cat, p, of };
      }
      return null;
    };
    first(WEEK_DAYS, 'week')
      .then((w) => w ?? first(MONTH_DAYS, 'month'))
      .then((s) => alive && setStar(s), () => {});
    return () => {
      alive = false;
    };
  }, [cats]);
  return star;
}

/** Keşfet'in yıldızı: ebru çerçeveli tek kedi. Çektiysen kartına, çekmediysen haritadaki yerine gider. */
export function CatStar() {
  const t = useT();
  const star = useStar();
  const { sightings } = useApp();
  const photo = usePhoto(star?.cat.photoPath ?? null);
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
