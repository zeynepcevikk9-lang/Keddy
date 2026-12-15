// Konum gizliliği: kedinin tam noktası hiçbir yerde saklanmaz.
// Koordinatlar ~150 m'lik bir ızgaranın hücre merkezine yuvarlanır (sunucu da aynısını yapar).
export const LAT_STEP = 0.00135; // ~150 m
export const LNG_STEP = 0.0018; // ~150 m (İstanbul enleminde, ~41°)

export type LatLng = { lat: number; lng: number };

export function snapToCell(p: LatLng): LatLng {
  const lat = (Math.floor(p.lat / LAT_STEP) + 0.5) * LAT_STEP;
  const lng = (Math.floor(p.lng / LNG_STEP) + 0.5) * LNG_STEP;
  return { lat: round6(lat), lng: round6(lng) };
}

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Aynı kedi adaylarını bulurken kullanılan yarıçap (yaklaşık alan + kedinin gezinmesi). */
export const MATCH_RADIUS_M = 350;

export const ISTANBUL_CENTER: LatLng = { lat: 41.0256, lng: 28.9744 }; // Galata çevresi

/** Sunucudaki kaba İstanbul sınırı (0001_init.sql ile aynı). */
export function inIstanbul(p: LatLng): boolean {
  return p.lat >= 40.7 && p.lat <= 41.6 && p.lng >= 27.9 && p.lng <= 29.95;
}

export type LocationErrorKind = 'denied' | 'unavailable' | 'timeout' | 'insecure' | 'unsupported';

export class LocationError extends Error {
  constructor(readonly kind: LocationErrorKind) {
    super(`location:${kind}`);
  }
}

export function locationErrorKind(e: unknown): LocationErrorKind {
  if (e instanceof LocationError) return e.kind;
  const code = (e as GeolocationPositionError | null)?.code;
  if (code === 1) return 'denied';
  if (code === 3) return 'timeout';
  return 'unavailable';
}

const LAST_KEY = 'catstanbul.lastPos';

/** Son bilinen konum (yalnızca bu cihazda; harita açılışta oradan başlar). */
export function lastKnownPosition(): LatLng | null {
  try {
    const p = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as LatLng | null;
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null;
  } catch {
    return null;
  }
}
function remember(p: LatLng) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ lat: round6(p.lat), lng: round6(p.lng) }));
  } catch {
    /* gizli sekme */
  }
}

function once(opts: PositionOptions): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    // Bazı tarayıcılar (özellikle kurulu PWA'larda) hiç yanıt vermeyebiliyor: kendi zaman aşımımız da var.
    const guard = setTimeout(() => reject(new LocationError('timeout')), (opts.timeout ?? 10000) + 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(guard);
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        clearTimeout(guard);
        reject(new LocationError(locationErrorKind(err)));
      },
      opts,
    );
  });
}

/**
 * Konumu alır. Önce hassas (GPS) dener; kapalı alanda zaman aşımı olursa ya da GPS yoksa
 * daha kaba (Wi-Fi / baz istasyonu) konuma düşer. Hata her zaman LocationError'dır.
 */
export async function getCurrentPosition(timeoutMs = 10000): Promise<LatLng> {
  if (typeof window !== 'undefined' && window.isSecureContext === false) throw new LocationError('insecure');
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) throw new LocationError('unsupported');
  let p: LatLng;
  try {
    p = await once({ enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 });
  } catch (e) {
    if (locationErrorKind(e) === 'denied') throw e;
    p = await once({ enableHighAccuracy: false, timeout: timeoutMs + 5000, maximumAge: 5 * 60000 });
  }
  remember(p);
  return p;
}

/** Konum izninin durumu; tarayıcı söylemiyorsa 'unknown'. */
export async function locationPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> {
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return p ? (p.state as 'granted' | 'denied' | 'prompt') : 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Konumu canlı izler (yürüdükçe haritadaki nokta da yürür). Hemen bir kaba konum da ister ki
 * GPS kapalı alanda geç bulsa bile nokta çabuk görünsün. İzin reddedilirse izleme durur.
 * Dönen fonksiyon izlemeyi kapatır.
 */
export function watchMyPosition(onPos: (p: LatLng) => void, onErr?: (k: LocationErrorKind) => void): () => void {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    onErr?.('insecure');
    return () => {};
  }
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    onErr?.('unsupported');
    return () => {};
  }
  let stopped = false;
  let gotFine = false;
  const accept = (p: LatLng) => {
    if (stopped) return;
    remember(p);
    onPos(p);
  };
  const id = navigator.geolocation.watchPosition(
    (pos) => {
      gotFine = true;
      accept({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    },
    (err) => {
      const kind = locationErrorKind(err);
      if (kind === 'denied') stop();
      // zaman aşımında izleme sürer; ilk konum hiç gelmediyse sebebi bildir
      if (!gotFine || kind === 'denied') onErr?.(kind);
    },
    { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
  );
  once({ enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60000 })
    .then((p) => {
      if (!gotFine) accept(p);
    })
    .catch(() => {});
  function stop() {
    if (stopped) return;
    stopped = true;
    navigator.geolocation.clearWatch(id);
  }
  return stop;
}

/**
 * Açılışta konumu kendiliğinden istemek uygun mu? İzin verilmişse evet. Safari izni çoğu zaman
 * kalıcı tutmaz ("prompt" döner): daha önce konum alınmışsa yine iste. Reddedildiyse asla.
 */
export async function shouldAutoLocate(welcomed: boolean): Promise<boolean> {
  const s = await locationPermission();
  if (s === 'denied') return false;
  if (s === 'granted') return true;
  return welcomed || lastKnownPosition() !== null;
}
