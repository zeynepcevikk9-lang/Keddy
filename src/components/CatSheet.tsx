import { useState } from 'react';
import { useT } from '../i18n';
import { directionsUrl, type Place } from '../lib/directions';
import { CatSilhouette } from './Art';
import { Lightbox } from './Comments';
import './catsheet.css';

/** Haritadaki kedi kartının yuvarlak fotoğrafı: dokununca fotoğraf (ya da onOpen verilirse galeri) tam ekran açılır. */
export function SheetPhoto({ name, photo, pending, onOpen }: { name: string; photo: string; pending: boolean; onOpen?: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!photo)
    return (
      <span className="cat-ears">
        <div className={`avatar ${pending ? 'skeleton' : ''}`}>{!pending && <CatSilhouette size={34} />}</div>
      </span>
    );
  return (
    <span className="cat-ears">
      <button
        type="button"
        className="avatar sheet-photo-btn"
        style={{ backgroundImage: `url(${photo})` }}
        onClick={() => (onOpen ? onOpen() : setOpen(true))}
        aria-label={t('sheet.openPhoto', { name })}
        title={t('sheet.openPhoto', { name })}
      >
        <span className="sheet-photo-zoom" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" />
          </svg>
        </span>
      </button>
      {open && <Lightbox url={photo} alt={t('sheet.photoAlt', { name })} onClose={() => setOpen(false)} />}
    </span>
  );
}

/** Yakındaki bilinen bir yere yürüyüş yol tarifi; kedinin koordinatı ya da adresi gönderilmez. */
export function DirectionsButton({ to }: { to: Place }) {
  const t = useT();
  return (
    <a className="btn btn-ghost" href={directionsUrl(to)} target="_blank" rel="noopener noreferrer" title={t('sheet.directionsHint')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.5 21.5 12 12 21.5 2.5 12z" />
        <path d="M9 14v-2.5a1.5 1.5 0 0 1 1.5-1.5H15M13 8l2 2-2 2" />
      </svg>
      <span>{t('sheet.directions')}</span>
    </a>
  );
}
