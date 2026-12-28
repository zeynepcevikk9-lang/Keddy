import { App as KonstaApp } from 'konsta/react';
import { LogoMark } from './components/Logo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppCtx, type AppData, navigate, useRoute } from './AppContext';
import { store } from './data/store';
import type { Cat, Session, Sighting } from './data/types';
import { ackLocal, FOLLOW_POLL_MS, type FollowedCat, toggleLocal } from './lib/follows';
import { detectLang, LangContext, type Lang, translate } from './i18n';
import { CatDoodle } from './components/CatDetails';
import { NavBar } from './components/NavBar';
import { Welcome } from './components/Welcome';
import { OfflineBanner } from './components/OfflineBanner';
import { UpdateBanner } from './components/UpdateBanner';
import { VisitCat } from './components/VisitCat';
import { LegalScreen, NotFound } from './screens/LegalScreen';
import { AccountPrompt } from './components/AccountPrompt';
import { AuthGate, type GateView, NewPasswordScreen } from './components/AuthGate';
import { MapScreen } from './screens/MapScreen';
import { loadPopular } from './components/CatStar';
import { loadRecent } from './components/LiveLine';
import { CatchScreen } from './screens/CatchScreen';
import { CatScreen } from './screens/CatScreen';
import { CollectionScreen } from './screens/CollectionScreen';
import { HelpScreen } from './screens/HelpScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { TasksScreen } from './screens/TasksScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { WrappedScreen } from './screens/WrappedScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { LevelsScreen } from './screens/LevelsScreen';
import { LevelUp } from './components/LevelUp';
import { NotifyAgent } from './components/NotifyAgent';
import { hideIntro } from './lib/intro';
import { checkCatPhoto, prefetchCatCheck } from './lib/catDetect';
import { isOffline, withTimeout } from './lib/net';
import { flushOutbox, loadOutbox, outboxItems } from './lib/outbox';

const GUEST_KEY = 'keddy.guestOk';
/** Adres çubuğundaki "#access_token=..." gibi parçalar sayfa değildir: harita açılır. */
const SCREENS = new Set(['catch', 'cat', 'collection', 'tasks', 'explore', 'levels', 'help', 'profile', 'notifications', 'wrapped', 'auth']);
const LOGIN_TOAST = '__login';

export default function App() {
  const [lang, setLangState] = useState<Lang>(detectLang);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem('catstanbul.lang', l);
    document.documentElement.lang = l;
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // undefined: yükleniyor, null: oturum yok (giriş/kayıt ekranı)
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [nicknames, setNicknames] = useState<Record<string, string>>({});
  // İlk veri yüklemesi bitti mi (seviye kutlaması boş veriyle yanlış seviye görmesin)
  const [loaded, setLoaded] = useState(false);
  // Misafir "Hesap açmadan göz at" dediyse bu açılışta giriş ekranı bir daha çıkmaz.
  const [guestOk, setGuestOk] = useState(() => sessionStorage.getItem(GUEST_KEY) === '1');
  const [recovering, setRecovering] = useState(store.authRedirect === 'recovery');
  // Süresi dolmuş sıfırlama bağlantısı: giriş ekranı açılmıyorsa (zaten giriş yapılmışsa) kısa bir notla söyle.
  const [toast, setToast] = useState<string | null>(() => (store.authRedirect === 'expired' ? translate(lang, 'reset.expired') : null));

  // Kedi takibi: liste ve haberler (başkası yeniden gördü mü). Ana yüklemeyi bekletmez.
  const [follows, setFollows] = useState<FollowedCat[]>([]);
  const [followsOn, setFollowsOn] = useState(false);
  const followsRef = useRef<FollowedCat[]>([]);
  followsRef.current = follows;
  const refreshFollows = useCallback(async () => {
    try {
      const on = await store.followsEnabled();
      setFollowsOn(on);
      setFollows(on ? await store.myFollows() : []);
    } catch {
      // ağ hatası: eski liste kalır
    }
  }, []);
  const toggleFollow = useCallback(async (catId: string, on: boolean) => {
    const before = followsRef.current;
    setFollows(toggleLocal(before, catId, on));
    try {
      await store.setFollow(catId, on);
    } catch (e) {
      setFollows(before);
      throw e;
    }
  }, []);
  const ackFollow = useCallback((catId: string) => {
    const f = followsRef.current.find((x) => x.catId === catId);
    if (!f || f.fresh === 0) return;
    setFollows(ackLocal(followsRef.current, catId));
    store.ackFollow(catId).catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    const [c, s, n] = await Promise.all([store.listCats(), store.mySightings(), store.myNicknames()]);
    setCats(c);
    setSightings(s);
    setNicknames(n);
    setLoaded(true);
    refreshFollows();
  }, [refreshFollows]);

  // Haberleri uygulama açıkken birkaç dakikada bir ve uygulamaya dönünce yenile.
  useEffect(() => {
    if (!session || !followsOn) return;
    const tick = () => document.visibilityState === 'visible' && refreshFollows();
    const id = window.setInterval(tick, FOLLOW_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session, followsOn, refreshFollows]);

  useEffect(() => {
    store
      .init()
      .then(async (s) => {
        setSession(s);
        const last = s && store.lastKnown?.();
        if (last) {
          setCats(last.cats);
          setSightings(last.sightings);
          setNicknames(last.nicknames);
          setLoaded(true);
        }
        // Elde kopya varsa bağlantı hatası bütün uygulamayı hata ekranına çevirmesin.
        if (s) await refresh().catch((e: Error) => {
          if (!last) throw e;
          console.warn('Liste yenilenemedi:', e.message);
        });
      })
      .catch((e: Error) => {
        console.error('Keddy açılamadı:', e);
        setError(e.message);
      });
    return store.onSessionChange((s) => {
      setSession(s);
      refresh();
    });
  }, [refresh]);

  // Bağlantı geri gelince koleksiyon ve harita kendiliğinden yenilensin.
  useEffect(() => {
    if (!session) return;
    const on = () => void refresh().catch(() => {});
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [session, refresh]);

  // Çevrimdışı yakalanan kediler: açılışta, bağlantı gelince, uygulamaya dönünce ve dakikada bir denenir.
  const userId = session?.userId ?? null;
  const sendPending = useCallback(async () => {
    if (!userId || isOffline() || !outboxItems().some((p) => !p.problem)) return;
    try {
      if (!(await store.canUpload())) return;
      const sent = await flushOutbox(userId, {
        check: async (photo) => (await checkCatPhoto(photo))?.verdict ?? null,
        send: (p, photo) => {
          const { id: key, name, area, lat, lng, coat, moment, galleryHidden } = p;
          const common = { key, lat, lng, photo, moment, galleryHidden };
          return withTimeout<unknown>(p.catId ? store.addSighting({ ...common, catId: p.catId }) : store.createCat({ ...common, name, area, coat }), 60_000);
        },
      });
      if (!sent.length) return;
      setToast(sent.length === 1 ? translate(lang, 'outbox.sentOne', { name: sent[0] }) : translate(lang, 'outbox.sentMany', { n: sent.length }));
      await refresh();
    } catch (e) {
      console.warn('Bekleyen kediler yüklenemedi:', e);
    }
  }, [userId, lang, refresh]);
  // Kedi kontrolü modeli: kedi ekleyebilen (hesaplı) kullanıcıya, uygulama oturduktan sonra önden iner.
  const canCatch = !!session && !session.isGuest;
  useEffect(() => {
    if (!canCatch) return;
    const id = window.setTimeout(() => void prefetchCatCheck().catch(() => {}), 8000);
    return () => window.clearTimeout(id);
  }, [canCatch]);

  const sendRef = useRef(sendPending);
  sendRef.current = sendPending;
  useEffect(() => {
    const go = () => document.visibilityState === 'visible' && void sendRef.current();
    void loadOutbox(userId).then(go);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', go);
    const id = window.setInterval(go, 60_000);
    return () => {
      window.removeEventListener('online', go);
      document.removeEventListener('visibilitychange', go);
      window.clearInterval(id);
    };
  }, [userId, session?.isGuest]); // misafir hesap açınca kimlik aynı kalır: bekleyenler hemen yüklensin

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  // Uygulama hazır (ya da hata) olunca açılış animasyonu kalkar.
  const ready = session !== undefined || error !== null;
  useEffect(() => {
    if (ready) hideIntro();
  }, [ready]);

  const route = useRoute();

  // Misafir yalnızca bakar (sunucuda 0021_guest_read_only.sql). Hesap isteyen bir şeye dokununca kısa pencere
  // çıkar; hesap açınca ya da giriş yapınca kaldığı yere döner.
  const guest = store.mode !== 'local' && !!session?.isGuest;
  const [asking, setAsking] = useState(false);
  const returnTo = useRef<string | null>(null);
  const askAccount = useCallback((to: string) => {
    returnTo.current = to;
    setAsking(true);
  }, []);
  const stopAsking = useCallback(() => setAsking(false), []);
  const needAccount = useCallback(() => {
    if (guest) askAccount(window.location.hash.replace(/^#/, '') || '/map');
    return guest;
  }, [guest, askAccount]);
  useEffect(() => {
    if (!guest) return;
    // Uygulamadaki bütün "Yakala" bağlantıları: kamera açılmadan, bulunduğu ekranda sorulur.
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('a[href="#/catch"]')) return;
      e.preventDefault();
      askAccount('/catch');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [guest, askAccount]);
  useEffect(() => {
    // Adres çubuğundan ya da eski bir bağlantıdan gelen misafir.
    if (guest && route[0] === 'catch') {
      window.location.replace('#/map');
      askAccount('/catch');
    } else if (route[0] === 'auth') setAsking(false);
  }, [guest, route, askAccount]);
  const data = useMemo<AppData | null>(
    () => (session ? { session, cats, sightings, nicknames, refresh, guest, needAccount, loaded, toast: setToast, sendPending, follows, followsOn, toggleFollow, ackFollow } : null),
    [session, cats, sightings, nicknames, refresh, guest, needAccount, loaded, sendPending, follows, followsOn, toggleFollow, ackFollow],
  );

  // Twitter/X gibi: giriş yapmamış kişi uygulamadan önce "Hesap oluştur / Giriş yap" ekranını görür.
  // Giriş yapmış kullanıcı (oturum kalıcıdır) doğrudan uygulamaya geçer. Yerel deneme modunda hesap yoktur.
  const gateAtLaunch = store.mode !== 'local' && ready && !error && (session === null || (!!session?.isGuest && !guestOk));
  const gateFromRoute = route[0] === 'auth' && !!session?.isGuest && store.mode !== 'local';
  const finishAuth = (msg: string | null) => {
    setToast(msg ?? LOGIN_TOAST);
    if (route[0] === 'auth') navigate(returnTo.current ?? '/profile');
    returnTo.current = null;
  };
  const continueAsGuest = async () => {
    await store.continueAsGuest();
    sessionStorage.setItem(GUEST_KEY, '1');
    setGuestOk(true);
  };
  const toastText =
    toast === LOGIN_TOAST ? translate(lang, 'auth.loggedIn', { name: session?.username ?? '' }) : toast;

  // Harita bir kez açılınca sekmeler arasında gizli bekler; her dönüşte baştan kurulması en yavaş geçişti.
  const onMap = !!data && (route[0] === 'map' || route[0] === '' || (!SCREENS.has(route[0]) && !/^[a-z-]+$/.test(route[0])));
  const mapOpened = useRef(false);
  if (onMap) mapOpened.current = true;
  if (!data) mapOpened.current = false;
  // Keşfet'in sunucudan gelen satırları, ilk dokunuştan önce arkada hazırlanır.
  useEffect(() => {
    if (!loaded || isOffline()) return;
    const id = window.setTimeout(() => {
      void loadPopular().catch(() => {});
      void loadRecent().catch(() => {});
    }, 1500);
    return () => window.clearTimeout(id);
  }, [loaded]);

  let screen = null;
  if (data && !onMap) {
    switch (route[0]) {
      case 'catch':
        screen = guest ? null : <CatchScreen />;
        break;
      case 'cat':
        screen = <CatScreen id={route[1]} fresh={route[2] === 'new' ? 'new' : route[2] === 'again' ? 'again' : null} />;
        break;
      case 'collection':
        screen = <CollectionScreen route={route} />;
        break;
      case 'tasks':
        screen = <TasksScreen />;
        break;
      case 'explore':
        screen = <ExploreScreen route={route} />;
        break;
      case 'levels':
        screen = <LevelsScreen />;
        break;
      case 'help':
        screen = <HelpScreen />;
        break;
      case 'profile':
        screen = <ProfileScreen />;
        break;
      case 'notifications':
        screen = <NotificationsScreen />;
        break;
      case 'wrapped':
        screen = <WrappedScreen initial={route[1]} />;
        break;
      case 'auth':
        screen = <ExploreScreen route={['explore']} />;
        break;
      default:
        screen = <NotFound />;
    }
  }

  let overlay = null;
  // Gizlilik ve koşullar giriş ekranının da üstünde açılır (kayıt olmadan okunabilmeli).
  if (route[0] === 'privacy' || route[0] === 'terms') {
    overlay = <LegalScreen doc={route[0]} />;
  } else if (recovering && session && !session.isGuest) {
    overlay = (
      <NewPasswordScreen
        onDone={(msg) => {
          setRecovering(false);
          setToast(msg);
        }}
      />
    );
  } else if (gateAtLaunch) {
    overlay = <AuthGate key="launch" guestCards={guest && sightings.length > 0} onGuest={continueAsGuest} onDone={finishAuth} />;
  } else if (gateFromRoute) {
    overlay = (
      <AuthGate
        key={route[1]}
        initial={(['register', 'login', 'forgot'].includes(route[1]) ? route[1] : 'home') as GateView}
        guestCards={sightings.length > 0}
        onClose={() => {
          returnTo.current = null;
          if (history.length > 1) history.back();
          else navigate('/profile');
        }}
        onDone={finishAuth}
      />
    );
  }

  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <KonstaApp theme="ios" dark={false} safeAreas>
      <div className={`app-frame${overlay && (overlay.type === AuthGate || overlay.type === NewPasswordScreen) ? ' gate-open' : ''}`}>
      <div className="ebru-ground" aria-hidden="true" />
      {/* Kamerada şerit kapatma düğmesini örter; orada aynı bilgi ipucu satırında durur. */}
      {route[0] !== 'catch' && <OfflineBanner />}
      {overlay}
      {toastText && !overlay && (
        <p className="toast" role="status" onClick={() => setToast(null)}>
          {toastText}
        </p>
      )}
      {overlay && session === null ? null : data ? (
        <AppCtx.Provider value={data}>
          {!onMap && <main key="page" className={`screen screen-${route[0]}`}>{screen}</main>}
          {mapOpened.current && (
            <main key="map" className={`screen screen-map${onMap ? '' : ' screen-off'}`} {...(onMap ? {} : { inert: '', 'aria-hidden': true })}>
              <MapScreen focus={onMap && (route[0] === 'map' || route[0] === '') ? route[1] : undefined} active={onMap} />
            </main>
          )}
          {route[0] !== 'catch' && route[0] !== 'wrapped' && <NavBar active={route[0] || 'map'} />}
          {!overlay && <Welcome />}
          {!overlay && asking && guest && <AccountPrompt onClose={stopAsking} />}
          {!overlay && localStorage.getItem('catstanbul.welcomed') && <LevelUp paused={!loaded || route[0] === 'catch'} />}
          {!overlay && localStorage.getItem('catstanbul.welcomed') && <VisitCat route={route[0]} />}
          <NotifyAgent route={route[0] || 'map'} />
          {/* Kedi kaydederken araya girmesin; kayıt bitince görünür. */}
          <UpdateBanner hidden={route[0] === 'catch'} />
        </AppCtx.Provider>
      ) : (
        <div className="splash">
          {error ? (
            <div className="load-fail" role="alert">
              <CatDoodle pose="peek" />
              <strong>{translate(lang, 'load.failTitle')}</strong>
              <p className="small">{translate(lang, 'load.failBody')}</p>
              <button className="btn btn-primary" onClick={() => location.reload()}>{translate(lang, 'load.retry')}</button>
            </div>
          ) : (
            <>
              <LogoMark size={88} className="splash-mark" />
              <div className="brand">Keddy</div>
            </>
          )}
        </div>
      )}
      </div>
      </KonstaApp>
    </LangContext.Provider>
  );
}
