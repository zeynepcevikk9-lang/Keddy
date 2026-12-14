import { useState } from 'react';
import { useApp } from '../AppContext';
import { useT } from '../i18n';
import { dismissPrompt, enableNotifications, loadPrefs, permissionView, promptDismissed } from '../lib/notify';
import './notify.css';

/**
 * Nazik izin kartı: tarayıcı izin penceresi ancak kullanıcı "Hatırlat" deyince açılır.
 * Yalnızca en az bir kedi görmüş, henüz karar vermemiş kullanıcıya bir kez gösterilir.
 */
export function NotifyPrompt() {
  const t = useT();
  const { sightings } = useApp();
  const [hidden, setHidden] = useState(() => promptDismissed() || permissionView() !== 'default' || loadPrefs().enabled);
  if (hidden || sightings.length === 0) return null;
  const close = () => {
    dismissPrompt();
    setHidden(true);
  };
  return (
    <section className="panel notify-prompt" aria-labelledby="notify-prompt-title">
      <h2 id="notify-prompt-title">{t('notify.promptTitle')}</h2>
      <p className="small">{t('notify.promptBody')}</p>
      <div className="actions">
        <button className="btn btn-primary btn-small" onClick={() => enableNotifications(loadPrefs()).finally(close)}>
          {t('notify.promptYes')}
        </button>
        <button className="btn btn-ghost btn-small" onClick={close}>{t('notify.promptNo')}</button>
      </div>
    </section>
  );
}
