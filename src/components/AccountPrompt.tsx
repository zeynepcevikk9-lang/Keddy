import { useEffect } from 'react';
import { navigate } from '../AppContext';
import { useT } from '../i18n';

/** Misafir kedi eklemek, yorum yazmak, beğenmek, takip etmek ya da bildirmek isteyince çıkan kısa pencere. */
export function AccountPrompt({ onClose }: { onClose: () => void }) {
  const t = useT();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return (
    <div className="welcome-backdrop" onClick={onClose}>
      <section className="welcome account-ask" role="dialog" aria-modal="true" aria-labelledby="ask-title" onClick={(e) => e.stopPropagation()}>
        <h1 id="ask-title">{t('ask.title')}</h1>
        <p className="muted">{t('ask.body')}</p>
        <button className="btn btn-primary" onClick={() => navigate('/auth/register')} autoFocus>{t('gate.register')}</button>
        <button className="btn btn-ghost" onClick={() => navigate('/auth/login')}>{t('gate.login')}</button>
        <button className="linkbtn" onClick={onClose}>{t('ask.later')}</button>
      </section>
    </div>
  );
}
