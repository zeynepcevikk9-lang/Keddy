// "Ana ekrana ekle": hangi telefonda nasıl yapılır ve ipucu ne zaman görünür.
import { isIos, isStandalone } from './notify';

/**
 * Kurulu uygulama adrese bağlıdır: eski adresten (keddy.pointcraft.com.tr) kurulan Keddy taşınınca orada
 * kalır. Bu yüzden kurulum yalnızca kalıcı adreste önerilir.
 */
const INSTALL_HOSTS = ['keddy.com.tr', 'localhost', '127.0.0.1'];
export const installHost = (host: string) => INSTALL_HOSTS.includes(host);

type PromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
export type InstallWay = 'prompt' | 'ios' | 'none';

let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Uygulama içi tarayıcılarda (Instagram, Facebook...) "Ana Ekrana Ekle" yoktur. */
const inAppBrowser = (ua: string) => /FBAN|FBAV|Instagram|Line\/|Twitter|TikTok|musical_ly/i.test(ua);

/** Saf karar (test edilir). */
export function wayFor(o: { host: string; standalone: boolean; hasPrompt: boolean; ios: boolean; phone: boolean; ua: string }): InstallWay {
  if (o.standalone || !o.phone || !installHost(o.host)) return 'none';
  if (o.hasPrompt) return 'prompt';
  return o.ios && !inAppBrowser(o.ua) ? 'ios' : 'none';
}

export function installWay(): InstallWay {
  return wayFor({
    host: window.location.hostname,
    standalone: isStandalone(),
    hasPrompt: !!deferred,
    ios: isIos(),
    phone: window.matchMedia('(pointer: coarse)').matches,
    ua: navigator.userAgent,
  });
}

/** Açılışta bir kez: Chrome'un kendi şeridi yerine ipucu bizim seçtiğimiz yerde çıkar. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as PromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}
export function subscribeInstall(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Tarayıcının kurulum penceresini açar (olay yalnızca bir kez kullanılabilir). */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  emit();
  return outcome === 'accepted';
}

const HINT_KEY = 'keddy.installHintClosed';
export function hintClosed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return true;
  }
}
export function closeHint() {
  try {
    localStorage.setItem(HINT_KEY, '1');
  } catch {
    /* gizli sekme */
  }
}
