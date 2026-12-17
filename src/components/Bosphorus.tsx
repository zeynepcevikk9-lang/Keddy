import { useContext } from 'react';
import { heroPhoto, type HeroPhoto } from '../data/heroPhotos';
import { LangContext } from '../i18n';
import { Scene } from './Scene';
import { PinIcon } from './Icons';

/**
 * Kapak görseli: önce gerçek kedi fotoğrafı, yoksa gerçek İstanbul fotoğrafı (data/heroPhotos.ts,
 * public/photos/), o da yoksa düz İstanbul kartpostalı (Scene). İstanbul fotoğrafında altta yer adı
 * etiketi (kartpostal gibi) ve köşede lisans künyesi görünür.
 */
export function Bosphorus({ className, label, photo, backdrop = 0, tint, caption = true, scene }: { className?: string; label?: string; photo?: string | null; backdrop?: number; tint?: string; caption?: boolean; scene?: HeroPhoto }) {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  const bg = scene ?? heroPhoto(backdrop);
  return (
    <div className={`bosphorus ${photo ? 'has-cat' : ''} ${!photo && bg ? 'has-photo' : ''} ${className ?? ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {!photo && !bg && <Scene tint={tint} />}
      {!photo && bg && (
        <>
          <img className="bz-backdrop" src={import.meta.env.BASE_URL + bg.src} alt={label ? '' : bg.alt[L]} style={bg.focus ? { objectPosition: bg.focus } : undefined} />
          {caption && (
            <>
              <span className="bz-place">
                <PinIcon size={13} />
                {bg.place[L]}
              </span>
              <span className="bz-credit">{L === 'tr' ? bg.credit : bg.credit.replace(/^Foto:/, 'Photo:')}</span>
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
