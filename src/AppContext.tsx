import { createContext, useContext, useEffect, useState } from 'react';
import { store } from './data/store';
import type { Cat, Session, Sighting } from './data/types';
import type { FollowedCat } from './lib/follows';

export type AppData = {
  session: Session;
  cats: Cat[];
  sightings: Sighting[];
  nicknames: Record<string, string>;
  refresh: () => Promise<void>;
  /** Hesap açmamış (anonim) kullanıcı: yalnızca bakar. Yerel deneme modunda hep false. */
  guest: boolean;
  /** Misafirse "Devam etmek için hesap aç" penceresini açar ve true döner; hesaplıysa false. */
  needAccount: () => boolean;
  /** İlk veri yüklemesi bitti mi (boş liste "henüz yüklenmedi" mi "gerçekten boş" mu ayırt etmek için). */
  loaded: boolean;
  /** Altta kısa bir bilgi gösterir. */
  toast: (msg: string) => void;
  /** Çevrimdışı yakalanıp bekleyen kedileri yüklemeyi dener. */
  sendPending: () => void;
  /** Takip ettiğin kediler ve haberleri (0014). followsOn false ise sunucu desteklemiyor: düğme gizlenir. */
  follows: FollowedCat[];
  followsOn: boolean;
  /** Takip et / bırak (ekranda hemen değişir; hata olursa geri alınır ve hata fırlatılır). */
  toggleFollow: (catId: string, on: boolean) => Promise<void>;
  /** Kedi kartı açıldı: o kedinin "yeni" haberi okunmuş sayılır. */
  ackFollow: (catId: string) => void;
};

export const AppCtx = createContext<AppData | null>(null);

export function useApp(): AppData {
  const v = useContext(AppCtx);
  if (!v) throw new Error('AppCtx missing');
  return v;
}

// Bir kez bulunan adresler: sekmeye dönünce kartlar boş kareyle değil, fotoğrafıyla başlar.
const urls = new Map<string, string>();
const urlKey = (path: string, small: boolean) => (small ? `s:${path}` : path);
export const knownPhoto = (path: string | null | undefined, small = false) => (path && urls.get(urlKey(path, small))) || '';
export async function photoUrl(path: string, small = false): Promise<string> {
  const url = await store.photoUrl(path, small);
  if (url) urls.set(urlKey(path, small), url);
  return url;
}

/** Fotoğrafın adresi. `small`: liste kartları ve rozetler için küçük kopya. */
export function usePhoto(path: string | null | undefined, small = false): string {
  const [got, setGot] = useState({ path, url: '' });
  useEffect(() => {
    let alive = true;
    if (path && !knownPhoto(path, small)) photoUrl(path, small).then((url) => alive && setGot({ path, url }), () => {});
    return () => {
      alive = false;
    };
  }, [path, small]);
  return knownPhoto(path, small) || (got.path === path ? got.url : '');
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
