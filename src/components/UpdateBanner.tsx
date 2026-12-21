import { useSyncExternalStore } from 'react';
import { useT } from '../i18n';
import { applyUpdate, dismissUpdate, subscribeUpdate, updateReady } from '../lib/swUpdate';

/** Yeni sürüm indirildiğinde altta küçük bir şerit: "Yeni sürüm var" + Yenile. */
export function UpdateBanner({ hidden = false }: { hidden?: boolean }) {
  const t = useT();
  const ready = useSyncExternalStore(subscribeUpdate, updateReady, () => false);
  if (!ready || hidden) return null;
  return (
    <div className="update-banner" role="status" aria-live="polite">
      <span>{t('update.ready')}</span>
      <button type="button" className="update-go" onClick={() => void applyUpdate()}>
        {t('update.reload')}
      </button>
      <button type="button" className="update-later" onClick={dismissUpdate} aria-label={t('update.later')} title={t('update.later')}>
        ×
      </button>
    </div>
  );
}
