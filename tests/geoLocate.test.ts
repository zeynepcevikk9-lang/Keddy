import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COARSE_AFTER_MS, getCurrentPosition, ISTANBUL_CENTER, LocationError, pickerStart, shouldAutoLocate } from '../src/lib/geo';

type Call = { opts: PositionOptions; ok: PositionCallback; fail: PositionErrorCallback };

function fakeGeo() {
  const calls: Call[] = [];
  const geo = {
    getCurrentPosition: (ok: PositionCallback, fail?: PositionErrorCallback | null, opts?: PositionOptions) => {
      calls.push({ ok, fail: fail!, opts: opts ?? {} });
    },
  };
  const pos = (lat: number, lng: number) => ({ coords: { latitude: lat, longitude: lng } }) as GeolocationPosition;
  const err = (code: number) => ({ code }) as GeolocationPositionError;
  return { geo, calls, pos, err };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('getCurrentPosition', () => {
  it('uses the GPS fix when it comes quickly, without asking for a coarse one', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(12000, f.geo);
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].opts.enableHighAccuracy).toBe(true);
    f.calls[0].ok(f.pos(41.03, 28.98));
    await expect(p).resolves.toEqual({ lat: 41.03, lng: 28.98 });
    await vi.advanceTimersByTimeAsync(COARSE_AFTER_MS + 100);
    expect(f.calls).toHaveLength(1);
  });

  it('also asks for a coarse fix when GPS is slow, and takes whichever comes first', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(12000, f.geo);
    await vi.advanceTimersByTimeAsync(COARSE_AFTER_MS);
    expect(f.calls).toHaveLength(2);
    expect(f.calls[1].opts.enableHighAccuracy).toBe(false);
    f.calls[1].ok(f.pos(40.99, 29.03)); // Kadıköy, Wi-Fi ile
    await expect(p).resolves.toEqual({ lat: 40.99, lng: 29.03 });
    f.calls[0].ok(f.pos(41, 29)); // geç gelen GPS sonucu değiştirmez
  });

  it('answers within a few seconds indoors instead of ~30 s', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(12000, f.geo);
    await vi.advanceTimersByTimeAsync(COARSE_AFTER_MS + 500);
    f.calls[1].ok(f.pos(41.01, 28.97));
    await expect(p).resolves.toBeTruthy();
  });

  it('reports a permission denial right away', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(12000, f.geo);
    f.calls[0].fail(f.err(1));
    await expect(p).rejects.toMatchObject({ kind: 'denied' });
    expect(f.calls).toHaveLength(1);
  });

  it('falls back to coarse at once when GPS errors, and fails only if both fail', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(12000, f.geo);
    const done = vi.fn();
    p.catch(done);
    f.calls[0].fail(f.err(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(f.calls).toHaveLength(2);
    expect(done).not.toHaveBeenCalled();
    f.calls[1].fail(f.err(3));
    await expect(p).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('times out by itself when the browser never answers (seen in installed PWAs)', async () => {
    const f = fakeGeo();
    const p = getCurrentPosition(1000, f.geo);
    const r = expect(p).rejects.toBeInstanceOf(LocationError);
    await vi.advanceTimersByTimeAsync(60000);
    await r;
    await expect(p).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('turns a throwing geolocation API into a LocationError', async () => {
    const geo = { getCurrentPosition: () => { throw new Error('boom'); } };
    const p = getCurrentPosition(1000, geo);
    await expect(p).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('shouldAutoLocate', () => {
  it('locates when allowed, never when denied', () => {
    expect(shouldAutoLocate('granted', false)).toBe(true);
    expect(shouldAutoLocate('denied', true)).toBe(false);
  });
  it('on iOS "Ask" (always prompt) locates only if the user shared location before', () => {
    expect(shouldAutoLocate('prompt', true)).toBe(true);
    expect(shouldAutoLocate('prompt', false)).toBe(false);
    expect(shouldAutoLocate('unknown', true)).toBe(true);
  });
});

describe('pickerStart', () => {
  const kadikoy = { lat: 40.99, lng: 29.03 };
  const ankara = { lat: 39.92, lng: 32.85 };
  it('starts the manual pin where the user is when inside Istanbul', () => {
    expect(pickerStart(kadikoy, null)).toEqual(kadikoy);
    expect(pickerStart(null, kadikoy)).toEqual(kadikoy);
  });
  it('never opens the pin map outside Istanbul (confirm would be disabled)', () => {
    expect(pickerStart(ankara, ankara)).toEqual(ISTANBUL_CENTER);
    expect(pickerStart(ankara, kadikoy)).toEqual(kadikoy);
  });
});
