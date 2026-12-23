import { useState, useSyncExternalStore } from 'react';
import { useApp } from '../AppContext';
import { useT } from '../i18n';
import { closeHint, hintClosed, installWay, promptInstall, subscribeInstall } from '../lib/install';
import './pwa.css';

/**
 * Tek küçük "telefonuna ekle" ipucu. `once`: ilk kediden sonra koleksiyonda görünür, kapatılınca bir daha
 * çıkmaz. Profildeki hep durur (uygulama zaten kuruluysa ikisi de görünmez).
 */
export function InstallHint({ once = false }: { once?: boolean }) {
  const t = useT();
  const { session, sightings } = useApp();
  const way = useSyncExternalStore(subscribeInstall, installWay, () => 'none' as const);
  const [closed, setClosed] = useState(() => once && hintClosed());
  if (way === 'none' || closed || (once && sightings.length === 0)) return null;
  const close = () => {
    closeHint();
    setClosed(true);
  };
  const guest = way === 'ios' && session.isGuest;
  return (
    <section className="panel install-hint" aria-label={t('install.title')}>
      <div className="grow">
        <strong>{t('install.title')}</strong>
        <p className="muted small">{way === 'prompt' ? t('install.body') : guest ? t('install.iosGuest') : `${t('install.ios')} ${t('install.iosLogin')}`}</p>
      </div>
      {way === 'prompt' && (
        <button className="btn btn-primary btn-small" onClick={() => promptInstall().then((ok) => !ok && once && close()).catch(() => {})}>
          {t('install.add')}
        </button>
      )}
      {guest && <a className="btn btn-primary btn-small" href="#/auth/register">{t('install.iosAccount')}</a>}
      {once && (
        <button className="install-x" onClick={close} aria-label={t('install.close')}>
          ×
        </button>
      )}
    </section>
  );
}
