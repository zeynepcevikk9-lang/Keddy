import { useEffect, useState } from 'react';

// Sekmeler arasında gezerken aynı bilgi her seferinde sunucudan beklenmesin: son bilinen değer hemen görünür,
// eskidiyse arkada yenilenir. Yalnızca bu açılış boyunca bellekte tutulur.
const FRESH_MS = 60_000;
type Entry = { value?: unknown; at: number; busy?: Promise<unknown> };
const entries = new Map<string, Entry>();

/** Değeri getirir; taze ise ağa çıkmaz, aynı anda iki kez istenirse tek istek gider. */
export function loadSeen<T>(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const e = entries.get(key) ?? { at: 0 };
  entries.set(key, e);
  if (e.busy) return e.busy as Promise<T>;
  if ('value' in e && now - e.at < FRESH_MS) return Promise.resolve(e.value as T);
  const p = load().then(
    (value) => {
      Object.assign(e, { value, at: Date.now(), busy: undefined });
      return value;
    },
    (err) => {
      e.busy = undefined;
      throw err;
    },
  );
  e.busy = p;
  return p;
}

/** Son bilinen değerle hemen çizer, gerekiyorsa arkada yeniler. Hiç değer yoksa undefined. */
export function useSeen<T>(key: string, load: () => Promise<T>): T | undefined {
  const [got, setGot] = useState<{ key: string; value: T } | null>(null);
  useEffect(() => {
    let alive = true;
    loadSeen(key, load).then((value) => alive && setGot({ key, value }), () => {});
    return () => {
      alive = false;
    };
    // load her çizimde yeni bir işlevdir; neyin istendiğini anahtar söyler.
  }, [key]);
  return got?.key === key ? got.value : (entries.get(key)?.value as T | undefined);
}
