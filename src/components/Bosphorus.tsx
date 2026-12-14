import { useContext } from 'react';
import { HERO_PHOTOS } from '../data/heroPhotos';
import { LangContext } from '../i18n';
import { Scene } from './Scene';

/**
 * Kapak görseli: önce gerçek kedi fotoğrafı, yoksa gerçek İstanbul fotoğrafı (data/heroPhotos.ts,
 * public/photos/), o da yoksa düz İstanbul kartpostalı (Scene).
 */
export function Bosphorus({ className, label, photo, backdrop = 0, tint }: { className?: string; label?: string; photo?: string | null; backdrop?: number; tint?: string }) {
  const { lang } = useContext(LangContext);
  const bg = HERO_PHOTOS.length ? HERO_PHOTOS[backdrop % HERO_PHOTOS.length] : null;
  return (
    <div className={`bosphorus ${photo ? 'has-cat' : ''} ${className ?? ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {!photo && !bg && <Scene tint={tint} />}
      {!photo && bg && <img className="bz-backdrop" src={import.meta.env.BASE_URL + bg.src} alt={bg.alt[lang === 'tr' ? 'tr' : 'en']} />}
      {photo && (
        <div className="bz-cat">
          <img src={photo} alt="" />
        </div>
      )}
    </div>
  );
}
