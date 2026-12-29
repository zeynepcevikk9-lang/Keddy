import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { LangContext, type Lang, useT } from '../i18n';
import './langmenu.css';

export const LANGS: { id: Lang; name: string }[] = [
  { id: 'tr', name: 'Türkçe' },
  { id: 'en', name: 'English' },
];

/** Her ekranın üstündeki dil düğmesi: seçili dilin kodu (TR / EN) görünür, dokununca iki dilli liste açılır. */
export function LangMenu({ className = '' }: { className?: string }) {
  const t = useT();
  const { lang, setLang } = useContext(LangContext);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const items = () => [...(boxRef.current?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])];

  useEffect(() => {
    if (!open) return;
    items().find((x) => x.getAttribute('aria-checked') === 'true')?.focus({ preventScroll: true });
    const off = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', off, true);
    return () => document.removeEventListener('pointerdown', off, true);
  }, [open]);

  const close = () => {
    setOpen(false);
    btnRef.current?.focus({ preventScroll: true });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const all = items();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
    }
  };

  return (
    <div className={`langmenu ${className}`} ref={boxRef} onKeyDown={onKeyDown}>
      <button
        ref={btnRef}
        type="button"
        className="langmenu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('profile.language')}: ${LANGS.find((l) => l.id === lang)!.name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="langmenu-code">{lang.toUpperCase()}</span>
        <svg className="langmenu-arrow" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg>
      </button>
      {open && (
        <div className="langmenu-list" role="menu" aria-label={t('profile.language')}>
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitemradio"
              aria-checked={l.id === lang}
              lang={l.id}
              onClick={() => {
                setLang(l.id);
                close();
              }}
            >
              <span>{l.name}</span>
              {l.id === lang && (
                <svg className="langmenu-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
