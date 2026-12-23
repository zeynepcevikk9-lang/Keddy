import { useContext } from 'react';
import type { PlacePhoto } from '../data/placePhotos';
import { photoUrl } from '../data/placePhotos';
import { LangContext } from '../i18n';
import { PhotoCredit } from './PhotoCredit';
import { Scene } from './Scene';
import { districtFor } from '../data/istanbulDistricts';
import { postcardArtSvg } from '../lib/postcardArt';
import type { LatLng } from '../lib/geo';

/**
 * Kart/başlık görseli: yerin gerçek fotoğrafı (data/placePhotos.ts) . `credit` verilirse köşede künye düğmesi;
 * bağlantı olan kartlarda verilmez, künye kartın açtığı sayfadadır.
 * Fotoğraf yoksa `at` verildiyse o ilçenin kartpostal resmi (Koleksiyon'daki kartpostallarla aynı),
 * o da yoksa semt tonunda düz pastel zemin (Scene). Kapsayıcı boyutu sabittir (kayma olmaz);
 * görsel onu object-fit: cover ile doldurur.
 */
export function PlaceImage({ photo, tint, at, credit, eager = false }: { photo: PlacePhoto | null; tint?: string; at?: LatLng | null; credit?: 'on-photo' | 'at-top'; eager?: boolean }) {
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
      {credit && <PhotoCredit credit={photo.credit} className={credit === 'at-top' ? 'on-photo at-top' : credit} />}
    </span>
  );
}
