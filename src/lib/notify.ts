// Bildirim kararları. Saf fonksiyonlar (test edilir) + tarayıcı yardımcıları.
// Bütün bildirimler cihazda üretilir: konum ya da görme bilgisi sunucuya gönderilmez.
import { distanceMeters, type LatLng } from './geo';

export type NotifyPrefs = {
  enabled: boolean; // kullanıcı ana anahtarı (tarayıcı izni ayrıca gerekir)
  nearby: boolean;
  streak: boolean;
  monthly: boolean;
  followed: boolean; // takip edilen kedi yeniden görülünce
  reminderHour: number; // 0..23, yerel saat
  quiet: boolean; // 22:00–08:00 arası sessiz
};

export const DEFAULT_PREFS: NotifyPrefs = {
  enabled: false,
  nearby: true,
  streak: true,
  monthly: true,
  followed: true,
  reminderHour: 19,
  quiet: true,
};

export const REMINDER_HOURS = [17, 18, 19, 20, 21];
export const QUIET_FROM = 22;
export const QUIET_TO = 8;
export const NEARBY_RADIUS_M = 150;
/** İki "yakında kedi" bildirimi arasında en az bu kadar süre geçer. */
export const NEARBY_COOLDOWN_MS = 20 * 60 * 1000;

export function inQuietHours(d: Date, quiet: boolean): boolean {
  if (!quiet) return false;
  const h = d.getHours();
  return h >= QUIET_FROM || h < QUIET_TO;
}

// --- Seri hatırlatması ---

/** Sayfa ile service worker arasında paylaşılan durum (IndexedDB'de tutulur). */
export type ReminderState = {
  enabled: boolean; // izin var + ana anahtar + seri hatırlatması açık
  hour: number;
  quiet: boolean;
  day: string; // durumun yazıldığı gün (yerel)
  allDone: boolean; // bugün kedi görüldü mü (seri güvende)
  left: number; // o gün kalan görev sayısı
  streak: number; // süren seri
  lastSentDay: string | null;
  /** Hazır metinler: aynı gün için ve (uygulama açılmadan geçen) sonraki gün için. */
  today: { title: string; body: string };
  next: { title: string; body: string };
};

export function reminderText(s: ReminderState, today: string) {
  return s.day === today ? s.today : s.next;
}

export function reminderDue(s: ReminderState, now: Date, today: string): boolean {
  if (!s.enabled) return false;
  if (s.lastSentDay === today) return false;
  if (s.day === today && s.allDone) return false;
  if (now.getHours() < s.hour) return false;
  if (inQuietHours(now, s.quiet)) return false;
  return true;
}

// --- Yakındaki kedi ---

export type NearbyCat = { id: string; name: string; lat: number; lng: number };
export type NearbyLog = { lastAt: number; perCat: Record<string, string> }; // kedi → son bildirim günü

export const EMPTY_LOG: NearbyLog = { lastAt: 0, perCat: {} };

/**
 * Bildirilecek en yakın kedi: yarıçap içinde, bugün görülmemiş, bugün bildirilmemiş.
 * Bekleme süresi dolmadıysa ya da sessiz saatteyse null.
 */
export function pickNearby(
  me: LatLng,
  cats: NearbyCat[],
  seenToday: Set<string>,
  log: NearbyLog,
  now: Date,
  today: string,
  quiet: boolean,
  radius = NEARBY_RADIUS_M,
): { cat: NearbyCat; distance: number } | null {
  if (inQuietHours(now, quiet)) return null;
  if (now.getTime() - log.lastAt < NEARBY_COOLDOWN_MS) return null;
  let best: { cat: NearbyCat; distance: number } | null = null;
  for (const c of cats) {
    if (seenToday.has(c.id) || log.perCat[c.id] === today) continue;
    const d = distanceMeters(me, c);
    if (d <= radius && (!best || d < best.distance)) best = { cat: c, distance: d };
  }
  return best;
}

export function markNearby(log: NearbyLog, catId: string, now: Date, today: string): NearbyLog {
  // Eski günlerin kayıtlarını at, depo büyümesin.
  const perCat: Record<string, string> = {};
  for (const [k, v] of Object.entries(log.perCat)) if (v === today) perCat[k] = v;
  perCat[catId] = today;
  return { lastAt: now.getTime(), perCat };
}

/** Kullanıcıya gösterilen mesafe: yaklaşık konum olduğu için 50 m'ye yuvarlanır, en az 50 m. */
export function roughDistance(m: number): string {
  return `${Math.max(50, Math.round(m / 50) * 50)} m`;
}

// --- Tarayıcı ---

export type PermissionView = 'granted' | 'default' | 'denied' | 'unsupported' | 'ios-install';

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function permissionView(): PermissionView {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  }
  return Notification.permission as PermissionView;
}

const PREFS_KEY = 'catstanbul.notify.prefs';
const LOG_KEY = 'catstanbul.notify.nearby';
const PROMPT_KEY = 'catstanbul.notify.promptDismissed';
/** Service worker'ın okuduğu IndexedDB anahtarı (public/notify-sw.js ile aynı). */
export const SW_STATE_KEY = 'catstanbul.notify.reminder';
export const PERIODIC_TAG = 'catstanbul-reminder';

export function loadPrefs(): NotifyPrefs {
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<NotifyPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}
export function savePrefs(p: NotifyPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  window.dispatchEvent(new Event('catstanbul:notify-prefs'));
}
export function loadLog(): NearbyLog {
  try {
    return { ...EMPTY_LOG, ...(JSON.parse(localStorage.getItem(LOG_KEY) ?? '{}') as Partial<NearbyLog>) };
  } catch {
    return EMPTY_LOG;
  }
}
export function saveLog(l: NearbyLog) {
  localStorage.setItem(LOG_KEY, JSON.stringify(l));
}
export function promptDismissed(): boolean {
  return localStorage.getItem(PROMPT_KEY) === '1';
}
export function dismissPrompt() {
  localStorage.setItem(PROMPT_KEY, '1');
}

/** İzin akışı: izin iste, açıksa ana anahtarı da aç. Profil ve Görevler ekranı da kullanır. */
export async function enableNotifications(prefs: NotifyPrefs): Promise<PermissionView> {
  let view = permissionView();
  if (view === 'default') {
    try {
      view = (await Notification.requestPermission()) as PermissionView;
    } catch {
      view = permissionView();
    }
  }
  if (view === 'granted') savePrefs({ ...prefs, enabled: true });
  return view;
}

/** Bildirimi service worker üzerinden gösterir (Android Chrome'da `new Notification` çalışmaz). */
export async function showNotification(title: string, body: string, url: string, tag: string): Promise<boolean> {
  if (permissionView() !== 'granted') return false;
  const icon = `${import.meta.env.BASE_URL}icon-192.png`;
  // Android durum çubuğu yalnızca saydamlığı kullanır: renkli ikon beyaz kare görünür, bu yüzden ayrı silüet.
  const badge = `${import.meta.env.BASE_URL}badge-96.png`;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, icon, badge, tag, data: { url } });
      return true;
    }
    const n = new Notification(title, { body, icon, tag });
    n.onclick = () => {
      window.focus();
      window.location.hash = url.replace(/^.*#/, '#');
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/** Ana ekrana eklenmiş Chrome'da günde birkaç kez arka planda uyanıp hatırlatmayı kontrol eder. */
export async function registerPeriodicReminder(on: boolean) {
  try {
    const reg = (await navigator.serviceWorker?.getRegistration()) as
      | (ServiceWorkerRegistration & { periodicSync?: { register(tag: string, o: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> } })
      | undefined;
    if (!reg?.periodicSync) return;
    if (!on) return void (await reg.periodicSync.unregister(PERIODIC_TAG));
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName });
    if (st.state === 'granted') await reg.periodicSync.register(PERIODIC_TAG, { minInterval: 3 * 60 * 60 * 1000 });
  } catch {
    // Desteklenmiyor: hatırlatma uygulama açıldığında gösterilir.
  }
}

export async function geoPermission(): Promise<PermissionState | 'unknown'> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' as PermissionName })).state;
  } catch {
    return 'unknown';
  }
}
