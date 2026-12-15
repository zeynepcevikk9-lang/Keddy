import { useEffect, useState } from 'react';
import { useT } from '../i18n';

/** Bağlantı yokken üstte ince bir şerit: uygulama açılır ama harita ve sunucu verisi gelmez. */
export function OfflineBanner() {
  const t = useT();
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!offline) return null;
  return (
    <p className="offline-banner" role="status">
      {t('offline.banner')}
    </p>
  );
}
