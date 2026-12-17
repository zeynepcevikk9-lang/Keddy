import { useContext } from 'react';
import type { PlacePhoto } from '../data/placePhotos';
import { photoUrl } from '../data/placePhotos';
import { LangContext } from '../i18n';
import { Scene } from './Scene';
import { districtFor } from '../data/istanbulDistricts';
import { postcardArtSvg } from '../lib/postcardArt';
import type { LatLng } from '../lib/geo';

/**
 * Kart/başlık görseli: yerin gerçek fotoğrafı (data/placePhotos.ts) ve köşede lisans künyesi.
 * Fotoğraf yoksa `at` verildiyse o ilçenin kartpostal resmi (Koleksiyon'daki kartpostallarla aynı),
 * o da yoksa semt tonunda düz pastel zemin (Scene). Kapsayıcı boyutu sabittir (kayma olmaz);
 * görsel onu object-fit: cover ile doldurur.
 */
export function PlaceImage({ photo, tint, at, credit = true, eager = false }: { photo: PlacePhoto | null; tint?: string; at?: LatLng | null; credit?: boolean; eager?: boolean }) {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  if (!photo && at) {
    const d = districtFor(at);
    const uid = `pi${d.id}${Math.round(at.lat * 1e4)}${Math.round(at.lng * 1e4)}`;
    return <span className="place-img place-art" role="img" aria-label={d.name} dangerouslySetInnerHTML={{ __html: postcardArtSvg(d, uid) }} />;
  }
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
      {credit && <span className="place-credit">{L === 'tr' ? photo.credit : photo.credit.replace(/^Foto:/, 'Photo:')}</span>}
    </span>
  );
}
