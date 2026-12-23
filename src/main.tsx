import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Yazı tipleri uygulamayla birlikte gelir (Google Fonts'a istek yok: gizlilik ve çevrimdışı kullanım).
import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/500-italic.css';
import 'leaflet/dist/leaflet.css';
import './theme.css';
import './styles.css';
import App from './App';
import { watchInkRings } from './lib/inkRing';
import { applyCalm } from './lib/motion';
import { registerSW } from 'virtual:pwa-register';
import { markUpdateReady } from './lib/swUpdate';
import { watchInstall } from './lib/install';

applyCalm();
watchInkRings();
watchInstall();

// Uygulama açıkken saatte bir ve her öne gelişte yeni sürüm var mı bakılır.
// Yeni sürüm bulunursa indirilir ve beklemeye alınır; kullanıcıya "Yeni sürüm var, yenile" şeridi
// gösterilir (eskiden sayfa habersizce yenileniyordu, yarım kalan kedi kaydı kaybolabiliyordu).
// Şeride basılmazsa uygulama bir sonraki açılışta yine sorar.
if ('serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      markUpdateReady(() => updateSW(true));
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => {
        if (navigator.onLine) reg.update().catch(() => undefined);
      };
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
