import { useContext } from 'react';
import { heroPhoto, type HeroPhoto } from '../data/heroPhotos';
import { LangContext } from '../i18n';
import { Scene } from './Scene';
import { PinIcon } from './Icons';
import { PhotoCredit } from './PhotoCredit';

/**
 * Kapak görseli: önce gerçek kedi fotoğrafı, yoksa gerçek İstanbul fotoğrafı (data/heroPhotos.ts,
 * public/photos/), o da yoksa düz İstanbul kartpostalı (Scene). İstanbul fotoğrafında altta yer adı
 * etiketi (kartpostal gibi) ve köşede künye düğmesi görünür.
 */
export function Bosphorus({ className, label, photo, backdrop = 0, tint, caption = true, scene }: { className?: string; label?: string; photo?: string | null; backdrop?: number; tint?: string; caption?: boolean; scene?: HeroPhoto }) {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  const bg = scene ?? heroPhoto(backdrop);
  return (
    <div className={`bosphorus ${photo ? 'has-cat' : ''} ${!photo && bg ? 'has-photo' : ''} ${className ?? ''}`} role={label && photo ? 'img' : undefined} aria-label={photo ? label : undefined}>
      {!photo && !bg && <Scene tint={tint} />}
      {!photo && bg && (
        <>
          <img className="bz-backdrop" src={import.meta.env.BASE_URL + bg.src} alt={label ?? bg.alt[L]} style={bg.focus ? { objectPosition: bg.focus } : undefined} />
          {caption && (
            <>
              <span className="bz-place">
                <PinIcon size={13} />
                {bg.place[L]}
              </span>
              <PhotoCredit credit={bg.credit} className="on-photo" />
            </>
          )}
        </>
      )}
      {photo && (
        <div className="bz-cat">
          <img src={photo} alt="" />
        </div>
      )}
    </div>
  );
}
