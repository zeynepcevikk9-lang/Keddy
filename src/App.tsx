import { LogoMark } from './components/Logo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppCtx, type AppData, useRoute } from './AppContext';
import { store } from './data/store';
import type { Cat, Session, Sighting } from './data/types';
import { detectLang, LangContext, type Lang, translate } from './i18n';
import { NavBar } from './components/NavBar';
import { Welcome } from './components/Welcome';
import { Bosphorus } from './components/Bosphorus';
import { MapScreen } from './screens/MapScreen';
import { CatchScreen } from './screens/CatchScreen';
import { CatScreen } from './screens/CatScreen';
import { CollectionScreen } from './screens/CollectionScreen';
import { HelpScreen } from './screens/HelpScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { TasksScreen } from './screens/TasksScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { WrappedScreen } from './screens/WrappedScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { NotifyAgent } from './components/NotifyAgent';
import { hideIntro } from './lib/intro';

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

  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [nicknames, setNicknames] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    const [c, s, n] = await Promise.all([store.listCats(), store.mySightings(), store.myNicknames()]);
    setCats(c);
    setSightings(s);
    setNicknames(n);
  }, []);

  useEffect(() => {
    store
      .init()
      .then(async (s) => {
        setSession(s);
        await refresh();
      })
      .catch((e: Error) => setError(e.message));
    return store.onSessionChange((s) => {
      setSession(s);
      refresh();
    });
  }, [refresh]);

  // Uygulama hazır (ya da hata) olunca açılış animasyonu kalkar.
  const ready = session !== null || error !== null;
  useEffect(() => {
    if (ready) hideIntro();
  }, [ready]);

  const route = useRoute();
  const data = useMemo<AppData | null>(
    () => (session ? { session, cats, sightings, nicknames, refresh } : null),
    [session, cats, sightings, nicknames, refresh],
  );

  let screen = null;
  if (data) {
    switch (route[0]) {
      case 'catch':
        screen = <CatchScreen />;
        break;
      case 'cat':
        screen = <CatScreen id={route[1]} fresh={route[2] === 'new' ? 'new' : route[2] === 'again' ? 'again' : null} />;
        break;
      case 'collection':
        screen = <CollectionScreen />;
        break;
      case 'tasks':
        screen = <TasksScreen />;
        break;
      case 'explore':
      case '':
        screen = <ExploreScreen route={route} />;
        break;
      case 'map':
        screen = <MapScreen focus={route[1]} />;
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
      default:
        screen = <ExploreScreen route={['explore']} />;
    }
  }

  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <aside className="desk-aside" aria-hidden="false">
        <div className="desk-scene"><Bosphorus /></div>
        <h1>{translate(lang, 'desk.title')}</h1>
        <p>{translate(lang, 'desk.body')}</p>
        <div className="desk-links">
          <a className="chip" href="#/explore">{translate(lang, 'nav.explore')}</a>
          <a className="chip" href="#/map">{translate(lang, 'nav.map')}</a>
          <a className="chip" href="#/collection">{translate(lang, 'nav.collection')}</a>
        </div>
        <p className="small muted">{translate(lang, 'desk.phone')}</p>
      </aside>
      <div className="app-frame">
      {data ? (
        <AppCtx.Provider value={data}>
          <main className={`screen screen-${route[0] || 'explore'}`}>{screen}</main>
          {route[0] !== 'catch' && route[0] !== 'wrapped' && <NavBar active={route[0] || 'explore'} />}
          <Welcome />
          <NotifyAgent route={route[0] || 'explore'} />
        </AppCtx.Provider>
      ) : (
        <div className="splash">
          <LogoMark size={88} className="splash-mark" />
          <div className="brand">Keddy</div>
          {error && <p className="error">{translate(lang, 'common.error', { msg: error })}</p>}
        </div>
      )}
      </div>
    </LangContext.Provider>
  );
}
