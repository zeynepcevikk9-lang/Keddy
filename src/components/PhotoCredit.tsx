import { useContext, useState } from 'react';
import { LangContext, useT } from '../i18n';

/**
 * Fotoğraf künyesi küçük bir "i" düğmesinin arkasında durur; dokununca açılır (CC lisansları künyeyi zorunlu tutar).
 * Bağlantı olan kartlarda düğme kullanılmaz: künye kartın açtığı sayfadaki fotoğraftadır.
 */
export function PhotoCredit({ credit, className = '' }: { credit: string; className?: string }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const [open, setOpen] = useState(false);
  return (
    <span className={`photo-credit ${className}`}>
      <button type="button" aria-expanded={open} aria-label={t('photo.credit')} onClick={() => setOpen((v) => !v)} onBlur={() => setOpen(false)}>
        i
      </button>
      {open && <span className="photo-credit-text" role="status">{lang === 'tr' ? credit : credit.replace(/^Foto:/, 'Photo:').replace('ebru kolajı', 'marbled collage')}</span>}
    </span>
  );
}
