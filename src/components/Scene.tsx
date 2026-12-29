import { heroPhoto } from '../data/heroPhotos';
import { PinIcon } from './Icons';
import { PhotoCredit } from './PhotoCredit';
import { useContext } from 'react';
import { LangContext, useT } from '../i18n';
import { yon, YonArt } from './Yon';

/**
 * Semt/rota kartlarının fotoğrafsız hali: çizim yok. Semt tonunda düz, yumuşak pastel zemin
 * ve üstünde çok soluk İznik çini deseni (dergi/seyahat rehberi sade dili).
 * Gerçek fotoğraf varsa kart onu gösterir, bu yalnızca zemin olarak kalır.
 */
export function Scene({ tint, className, label }: { variant?: 'dusk'; tint?: string; className?: string; label?: string; seed?: number; tower?: boolean }) {
  return (
    <div
      className={`scene scene-tile ${className ?? ''}`}
      style={tint ? { ['--hue' as string]: tint } : undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="scene-pat" />
    </div>
  );
}

/** Kartpostal pul damgası: dairesel "İSTANBUL" damgası ve dalgalı iptal çizgileri. */
export function Postmark({ className }: { className?: string }) {
  return (
    <svg className={`postmark ${className ?? ''}`} viewBox="0 0 150 80" aria-hidden="true">
      <defs>
        <path id="pm-arc" d="M48 40m-27 0a27 27 0 1 1 54 0a27 27 0 1 1-54 0" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="48" cy="40" r="34" strokeWidth="2" />
        <circle cx="48" cy="40" r="20" strokeWidth="1.2" />
        <path d="M84 24q8-6 16 0t16 0 16 0 16 0M84 34q8-6 16 0t16 0 16 0 16 0M84 44q8-6 16 0t16 0 16 0 16 0M84 54q8-6 16 0t16 0 16 0 16 0" strokeWidth="2" />
      </g>
      <text fontSize="8.4" fontWeight="700" letterSpacing="2.2" fill="currentColor">
        <textPath href="#pm-arc">İSTANBUL • KEDDY • 2026 •</textPath>
      </text>
      <text x="48" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
        34
      </text>
    </svg>
  );
}

/**
 * Sayfa başı: dergi/seyahat rehberi düzeni. Küçük büyük harfli üst satır, zarif serif başlık,
 * ince çizgi ve köşede İstanbul pul damgası. Gerçek İstanbul fotoğrafı eklenmişse (heroPhotos.ts)
 * başlığın üstünde geniş fotoğraf olarak görünür; yoksa çizim yerine sade metin başlığı kalır.
 */
export function PageHero({ title, kicker, seed = 0 }: { title: string; kicker?: string; seed?: number; tint?: string }) {
  const { lang } = useContext(LangContext);
  const t = useT();
  const L = lang === 'tr' ? 'tr' : 'en';
  const photo = heroPhoto(seed);
  if (yon) {
    const slot = title === t('tasks.title') ? 'gorev' : title === t('levels.title') ? 'seviye' : 'koleksiyon';
    return <section className="yon-hero"><div className="yon-hero-pic"><YonArt slot={slot} /></div><h1 className="display">{title}</h1></section>;
  }
  return (
    <section className={`page-hero ed-hero${photo ? ' has-photo' : ''}`}>
      {photo && (
        <figure className="ed-hero-photo">
          <img src={import.meta.env.BASE_URL + photo.src} alt={photo.alt[L]} loading="lazy" style={photo.focus ? { objectPosition: photo.focus } : undefined} />
          <figcaption>
            <span className="bz-place"><PinIcon size={13} />{photo.place[L]}</span>
            <PhotoCredit credit={photo.credit} className="on-photo" />
          </figcaption>
          <Postmark className="ed-postmark" />
        </figure>
      )}
      <div className="ed-hero-text">
        <span className="ed-kicker">{kicker ?? 'İstanbul · Keddy'}</span>
        <h1 className="display">{title}</h1>
      </div>
      {!photo && <Postmark className="ed-postmark" />}
    </section>
  );
}
