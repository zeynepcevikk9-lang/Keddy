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

/** Kediye uzaklık, yaklaşık: 200 m'nin altında sayı verilmez (null → "yakınında"), üstünde 100 m'ye yuvarlanır. */
export function approxDistance(m: number): string | null {
  if (m < 200) return null;
  const r = Math.round(m / 100) * 100;
  return r < 1000 ? `~${r} m` : `~${(r / 1000).toFixed(1)} km`;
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

type Geo = Pick<Geolocation, 'getCurrentPosition'>;

function once(geo: Geo, opts: PositionOptions, guardMs: number): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    // Bazı tarayıcılar (özellikle kurulu PWA'larda) hiç yanıt vermeyebiliyor: kendi zaman aşımımız da var.
    const guard = setTimeout(() => reject(new LocationError('timeout')), guardMs);
    try {
      geo.getCurrentPosition(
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
    } catch {
      clearTimeout(guard);
      reject(new LocationError('unavailable'));
    }
  });
}

/** Hassas (GPS) istek bu kadar sürede yanıt vermezse paralel olarak kaba (Wi-Fi / baz) konum da istenir. */
export const COARSE_AFTER_MS = 3000;

/**
 * Konumu alır. Önce hassas (GPS) ister; birkaç saniyede gelmezse aynı anda kaba (Wi-Fi / baz istasyonu)
 * konumu da ister ve hangisi önce gelirse onu kullanır. Eskiden ikisi sırayla deneniyordu ve kapalı
 * alanda ~30 sn dönüp duruyordu. İzin reddi hemen bildirilir. Hata her zaman LocationError'dır.
 * İzin penceresi açıkken geçen süre zaman aşımına sayılmasın diye kendi bekçimiz cömerttir.
 */
export async function getCurrentPosition(timeoutMs = 12000, geo?: Geo): Promise<LatLng> {
  if (!geo) {
    if (typeof window !== 'undefined' && window.isSecureContext === false) throw new LocationError('insecure');
    if (typeof navigator === 'undefined' || !navigator.geolocation) throw new LocationError('unsupported');
    geo = navigator.geolocation;
  }
  const g = geo;
  const p = await new Promise<LatLng>((resolve, reject) => {
    let done = false;
    let failures = 0;
    let coarseStarted = false;
    let lastErr: LocationError = new LocationError('timeout');
    const fail = (e: unknown) => {
      if (done) return;
      const err = e instanceof LocationError ? e : new LocationError(locationErrorKind(e));
      if (err.kind === 'denied') {
        done = true;
        clearTimeout(timer);
        return reject(err);
      }
      // 'unavailable' bilgisi 'timeout'tan daha açıklayıcıdır
      if (err.kind !== 'timeout' || lastErr.kind === 'timeout') lastErr = err;
      failures++;
      if (!coarseStarted) startCoarse();
      else if (failures >= 2) {
        done = true;
        reject(lastErr);
      }
    };
    const win = (pos: LatLng) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(pos);
    };
    const startCoarse = () => {
      if (coarseStarted || done) return;
      coarseStarted = true;
      clearTimeout(timer);
      once(g, { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 5 * 60000 }, timeoutMs + 15000).then(win, fail);
    };
    const timer = setTimeout(startCoarse, COARSE_AFTER_MS);
    once(g, { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }, timeoutMs + 15000).then(win, fail);
  });
  remember(p);
  return p;
}

/**
 * Sayfa açılınca konum kendiliğinden istensin mi? İzin verilmişse evet. iOS Safari "Sor" ayarında
 * izni her seferinde 'prompt' diye bildirir; kullanıcı daha önce konumunu paylaştıysa (son konum kayıtlı)
 * yine isteriz, yoksa harita hep Galata'da açılıyor ve "konum çalışmıyor" gibi görünüyordu.
 */
export function shouldAutoLocate(state: 'granted' | 'denied' | 'prompt' | 'unknown', hasLast: boolean): boolean {
  if (state === 'granted') return true;
  if (state === 'denied') return false;
  return hasLast;
}

/** Elle seçme haritasının başlangıç noktası: İstanbul dışındaysa merkeze döner. */
export function pickerStart(start: LatLng | null | undefined, last: LatLng | null): LatLng {
  if (start && inIstanbul(start)) return start;
  if (last && inIstanbul(last)) return last;
  return ISTANBUL_CENTER;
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

/** Telefon/tablet mi? Konum hatası mesajında doğru ayar yolunu göstermek için. */
export function isMobileDevice(
  ua = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
}

export type LocationMessageKey =
  | `loc.${LocationErrorKind | 'outside'}`
  | 'loc.deniedDesktop'
  | 'loc.unavailableDesktop'
  | 'loc.timeoutDesktop';

/**
 * Konum hatasının çeviri anahtarı. Bilgisayarda telefon ayarlarını anlatmak kafa karıştırıyordu:
 * masaüstünde tarayıcının adres çubuğu ve işletim sisteminin konum servisleri anlatılır.
 */
export function locationMessageKey(kind: LocationErrorKind | 'outside', mobile = isMobileDevice()): LocationMessageKey {
  if (!mobile && (kind === 'denied' || kind === 'unavailable' || kind === 'timeout')) return `loc.${kind}Desktop`;
  return `loc.${kind}`;
}

type WatchGeo = Pick<Geolocation, 'watchPosition' | 'clearWatch'>;

/** Canlı konumda bu kadar metreden kısa oynamalar (GPS titremesi) yok sayılır. */
export const LIVE_MIN_MOVE_M = 4;
/** Bundan kötü doğruluklu (metre) okumalar, elimizde daha iyisi varken noktayı zıplatmasın. */
export const LIVE_MAX_ACCURACY_M = 150;
/** Son konum cihazda en fazla bu sıklıkla güncellenir (her adımda localStorage'a yazmamak için). */
const LIVE_REMEMBER_MS = 30_000;

export type LiveFix = LatLng & { accuracy: number };

/**
 * Yeni canlı okuma noktayı taşımalı mı? İlk okuma her zaman kabul edilir. Sonrasında titreme (birkaç metre)
 * ve doğruluğu çok kötü okumalar (ör. kapalı alanda baz istasyonuna düşüş) elenir; doğruluk kötü ama
 * kişi gerçekten çok uzaklaştıysa (doğruluk yarıçapından fazla) yine kabul edilir.
 */
export function acceptLiveFix(prev: LiveFix | null, next: LiveFix): boolean {
  if (!prev) return true;
  const moved = distanceMeters(prev, next);
  if (next.accuracy > LIVE_MAX_ACCURACY_M && next.accuracy > prev.accuracy && moved < next.accuracy) return false;
  return moved >= LIVE_MIN_MOVE_M || next.accuracy < prev.accuracy / 2;
}

/**
 * Konumu canlı izler (yürürken nokta hareket etsin diye). İzin burada istenmez: yalnızca izin zaten
 * verilmişken (ilk konum alındıktan sonra) çağrılmalı. Durdurmak için dönen işlevi çağır.
 * Hata olursa (izin geri alındı, GPS kapandı) izleme kendini durdurur ve onError bir kez çağrılır.
 */
export function watchLivePosition(
  onFix: (p: LiveFix) => void,
  onError?: (kind: LocationErrorKind) => void,
  geo?: WatchGeo,
  now: () => number = Date.now,
): () => void {
  const g = geo ?? (typeof navigator !== 'undefined' ? navigator.geolocation : undefined);
  if (!g?.watchPosition) return () => {};
  let prev: LiveFix | null = null;
  let rememberedAt = -Infinity;
  let id: number | null = null;
  const stop = () => {
    if (id !== null) g.clearWatch(id);
    id = null;
  };
  try {
    id = g.watchPosition(
      (pos) => {
        const next: LiveFix = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? 9999 };
        if (!acceptLiveFix(prev, next)) return;
        prev = next;
        if (now() - rememberedAt >= LIVE_REMEMBER_MS) {
          rememberedAt = now();
          remember(next);
        }
        onFix(next);
      },
      (err) => {
        const kind = locationErrorKind(err);
        // Zaman aşımı geçicidir (tünel, kapalı alan): izleme sürer. Diğerlerinde durur.
        if (kind === 'timeout') return;
        stop();
        onError?.(kind);
      },
      // Pil: konum en fazla 10 sn eski olabilir; tarayıcı uygun olduğunda yeni okuma verir.
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    );
  } catch {
    stop();
  }
  return stop;
}
