import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acceptLiveFix, LIVE_MIN_MOVE_M, watchLivePosition } from '../src/lib/geo';

function fakeWatch() {
  let ok: PositionCallback | null = null;
  let fail: PositionErrorCallback | null = null;
  let opts: PositionOptions | undefined;
  const cleared: number[] = [];
  const geo = {
    watchPosition: (o: PositionCallback, f?: PositionErrorCallback | null, op?: PositionOptions) => {
      ok = o;
      fail = f ?? null;
      opts = op;
      return 7;
    },
    clearWatch: (id: number) => cleared.push(id),
  };
  const push = (lat: number, lng: number, accuracy = 10) => ok!({ coords: { latitude: lat, longitude: lng, accuracy } } as GeolocationPosition);
  const err = (code: number) => fail!({ code } as GeolocationPositionError);
  return { geo, push, err, cleared, opts: () => opts };
}

const writes: string[] = [];
beforeEach(() => {
  writes.length = 0;
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: (_k: string, v: string) => writes.push(v) });
});
afterEach(() => vi.unstubAllGlobals());

// ~1 m kuzey ≈ 0.000009°
const M = 0.000009;

describe('acceptLiveFix', () => {
  const a = { lat: 41.03, lng: 28.98, accuracy: 10 };
  it('takes the first fix', () => expect(acceptLiveFix(null, a)).toBe(true));
  it('ignores GPS jitter of a couple of metres', () => expect(acceptLiveFix(a, { ...a, lat: a.lat + 2 * M })).toBe(false));
  it('follows real steps', () => expect(acceptLiveFix(a, { ...a, lat: a.lat + (LIVE_MIN_MOVE_M + 2) * M })).toBe(true));
  it('skips a bad coarse reading that would make the dot jump', () =>
    expect(acceptLiveFix(a, { lat: a.lat + 100 * M, lng: a.lng, accuracy: 800 })).toBe(false));
  it('still accepts a bad reading when the person is clearly far away', () =>
    expect(acceptLiveFix(a, { lat: a.lat + 2000 * M, lng: a.lng, accuracy: 800 })).toBe(true));
  it('accepts a much more accurate reading even without movement', () =>
    expect(acceptLiveFix({ ...a, accuracy: 60 }, { ...a, accuracy: 8 })).toBe(true));
});

describe('watchLivePosition', () => {
  it('moves the dot as the person walks and stops cleanly', () => {
    const f = fakeWatch();
    const seen: number[] = [];
    let t = 0;
    const stop = watchLivePosition((p) => seen.push(p.lat), undefined, f.geo, () => t);
    expect(f.opts()?.enableHighAccuracy).toBe(true);
    f.push(41.03, 28.98);
    f.push(41.03 + M, 28.98); // titreme
    f.push(41.03 + 10 * M, 28.98);
    f.push(41.03 + 20 * M, 28.98);
    expect(seen).toHaveLength(3);
    stop();
    expect(f.cleared).toEqual([7]);
  });

  it('remembers the last position at most every 30 s', () => {
    const f = fakeWatch();
    let t = 0;
    watchLivePosition(() => {}, undefined, f.geo, () => t);
    f.push(41.03, 28.98);
    t = 5_000;
    f.push(41.03 + 10 * M, 28.98);
    t = 31_000;
    f.push(41.03 + 20 * M, 28.98);
    expect(writes).toHaveLength(2);
  });

  it('keeps watching through a timeout but stops when permission is taken back', () => {
    const f = fakeWatch();
    const errs: string[] = [];
    watchLivePosition(() => {}, (k) => errs.push(k), f.geo);
    f.err(3);
    expect(f.cleared).toEqual([]);
    f.err(1);
    expect(errs).toEqual(['denied']);
    expect(f.cleared).toEqual([7]);
  });

  it('does nothing without geolocation', () => {
    expect(() => watchLivePosition(() => {}, undefined, {} as never)()).not.toThrow();
  });
});
