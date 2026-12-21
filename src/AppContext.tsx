import { createContext, useContext, useEffect, useState } from 'react';
import { store } from './data/store';
import type { Cat, Session, Sighting } from './data/types';

export type AppData = {
  session: Session;
  cats: Cat[];
  sightings: Sighting[];
  nicknames: Record<string, string>;
  refresh: () => Promise<void>;
  /** İlk veri yüklemesi bitti mi (boş liste "henüz yüklenmedi" mi "gerçekten boş" mu ayırt etmek için). */
  loaded: boolean;
};

export const AppCtx = createContext<AppData | null>(null);

export function useApp(): AppData {
  const v = useContext(AppCtx);
  if (!v) throw new Error('AppCtx missing');
  return v;
}

export function usePhoto(path: string | null | undefined): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let alive = true;
    if (path) store.photoUrl(path).then((u) => alive && setUrl(u));
    else setUrl('');
    return () => {
      alive = false;
    };
  }, [path]);
  return url;
}

export function navigate(to: string) {
  window.location.hash = to;
}

export function useRoute(): string[] {
  const parse = () => (window.location.hash.replace(/^#\/?/, '') || 'map').split('/');
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      document.querySelector('.screen')?.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
