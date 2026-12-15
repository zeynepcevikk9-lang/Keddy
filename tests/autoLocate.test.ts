import { afterEach, describe, expect, it, vi } from 'vitest';
import { shouldAutoLocate } from '../src/lib/geo';

function stub(state: string | null, last: string | null) {
  vi.stubGlobal('navigator', state ? { permissions: { query: async () => ({ state }) } } : {});
  vi.stubGlobal('localStorage', { getItem: () => last, setItem: () => {} });
}

describe('açılışta konum', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reddedildiyse asla sormaz', async () => {
    stub('denied', '{"lat":41,"lng":29}');
    expect(await shouldAutoLocate(true)).toBe(false);
  });
  it('izin varsa sorar', async () => {
    stub('granted', null);
    expect(await shouldAutoLocate(false)).toBe(true);
  });
  it('Safari gibi her seferinde "prompt" diyen tarayıcıda daha önce konum alındıysa sorar', async () => {
    stub('prompt', '{"lat":41,"lng":29}');
    expect(await shouldAutoLocate(false)).toBe(true);
  });
  it('ilk açılışta karşılama kapanmadan sormaz', async () => {
    stub('prompt', null);
    expect(await shouldAutoLocate(false)).toBe(false);
    expect(await shouldAutoLocate(true)).toBe(true);
  });
  it('izin durumunu söylemeyen tarayıcıda da aynı kural', async () => {
    stub(null, null);
    expect(await shouldAutoLocate(false)).toBe(false);
  });
});
