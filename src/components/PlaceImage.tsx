import { useContext } from 'react';
import type { PlacePhoto } from '../data/placePhotos';
import { photoUrl } from '../data/placePhotos';
import { LangContext } from '../i18n';
import { Scene } from './Scene';

/**
 * Kart/başlık görseli: yerin gerçek fotoğrafı (data/placePhotos.ts) ve köşede lisans künyesi.
 * Fotoğraf yoksa semt tonunda düz pastel zemin (Scene). Kapsayıcı boyutu sabittir (kayma olmaz);
 * görsel onu object-fit: cover ile doldurur.
 */
export function PlaceImage({ photo, tint, credit = true, eager = false }: { photo: PlacePhoto | null; tint?: string; credit?: boolean; eager?: boolean }) {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  if (!photo) return <Scene tint={tint} />;
  return (
    <span className="place-img" style={tint ? { ['--hue' as string]: tint } : undefined}>
      <img
        src={photoUrl(photo)}
        alt={photo.alt[L]}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        style={photo.focus ? { objectPosition: photo.focus } : undefined}
      />
      {credit && <span className="place-credit">{photo.credit}</span>}
    </span>
  );
}
