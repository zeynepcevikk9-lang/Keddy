import { useContext, useEffect, useId, useMemo, useRef } from 'react';
import { HERO_PHOTOS } from '../data/heroPhotos';
import { LangContext } from '../i18n';
import { bosphorusSvg } from '../lib/bosphorus';

/**
 * İstanbul manzarası + (varsa) gerçek kedi fotoğrafı. Arkada gerçek bir İstanbul fotoğrafı varsa
 * (data/heroPhotos.ts) o, yoksa gün batımı göğü ve silüet; önde kedi fotoğrafı kemer biçimli bir
 * pencerede. Ekranda görünmüyorsa ya da sekme gizliyse animasyonlar durur; "hareketi azalt"ta hiç oynamaz.
 */
export function Bosphorus({ className, label, photo, backdrop = 0 }: { className?: string; label?: string; photo?: string | null; backdrop?: number }) {
  const { lang } = useContext(LangContext);
  const id = `bz${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const bg = HERO_PHOTOS.length ? HERO_PHOTOS[backdrop % HERO_PHOTOS.length] : null;
  const html = useMemo(() => bosphorusSvg({ id, sky: !bg, skyline: !bg, slice: true, attrs: 'aria-hidden="true"' }), [id, bg]);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = el.current;
    if (!box) return;
    let onScreen = true;
    const apply = () => box.classList.toggle('bz-paused', !onScreen || document.hidden);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([e]) => {
            onScreen = e.isIntersecting;
            apply();
          })
        : null;
    io?.observe(box);
    document.addEventListener('visibilitychange', apply);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', apply);
    };
  }, []);
  return (
    <div
      ref={el}
      className={`bosphorus ${photo ? 'has-cat' : ''} ${className ?? ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {bg && <img className="bz-backdrop" src={import.meta.env.BASE_URL + bg.src} alt={bg.alt[lang === 'tr' ? 'tr' : 'en']} />}
      <div className="bz-layer" dangerouslySetInnerHTML={{ __html: html }} />
      {photo && (
        <div className="bz-cat">
          <img src={photo} alt="" />
        </div>
      )}
    </div>
  );
}
