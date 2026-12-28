import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { introDuration } from '../src/lib/intro';

describe('açılış animasyonu süresi', () => {
  it('ilk açılışta tam oynar, sonra kısalır', () => {
    expect(introDuration({ firstTime: true, reducedMotion: false })).toBeGreaterThan(introDuration({ firstTime: false, reducedMotion: false }));
    expect(introDuration({ firstTime: false, reducedMotion: false })).toBeLessThanOrEqual(800);
  });
  it('hareket azaltma tercihinde beklemez', () => {
    expect(introDuration({ firstTime: true, reducedMotion: true })).toBe(0);
  });
});

describe('kedi gözü (src/intro/eye.js, index.html içine basılır)', () => {
  const src = readFileSync('src/intro/eye.js', 'utf8');
  it('satır içi çalışabilir: söz dizimi doğru, betiği erken kapatan etiket ya da import yok', () => {
    expect(() => new Function(src)).not.toThrow();
    expect(src).not.toMatch(/<\/script|<!--/i);
  });
  it('animasyon bitmeden kaldırılmaz', () => {
    const end = Number(/const END = ([\d.]+)/.exec(src)?.[1]);
    expect(introDuration({ firstTime: true, reducedMotion: false })).toBeGreaterThanOrEqual(end * 1000);
  });

  it('kolun çizimi yuvarlama hatasında taşmaz (t = 2.299999999999999 tarayıcıda çöküyordu)', () => {
    const ease = new Function(`${/const clamp = .*;/.exec(src)![0]}\n${/const ease = \(t, a, b\) => \{[\s\S]*?\n  \};/.exec(src)![0]}\nreturn ease;`)();
    for (let i = 0; i < 2000; i++) expect(ease(2.3 - i * 1e-16 - i * 1e-12, 1.95, 2.3)).toBeLessThanOrEqual(1);
    expect(ease(2.299999999999999, 1.95, 2.3)).toBeLessThanOrEqual(1);
  });
});

describe('kedi gözü çizimi', () => {
  // Tarayıcı yerine boş bir tuval: betiğin her anı hatasız çizdiğini doğrular.
  const play = (seen: boolean, calm: boolean) => {
    const noop: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'width' ? 10 : noop), set: () => true, apply: () => noop });
    const box = { isConnected: true, querySelector: () => ({ getContext: () => noop }), addEventListener: () => {} };
    let frame: ((now: number) => void) | null = null;
    const win: { keddyIntro?: { played: () => number } } = {};
    const env = {
      window: win,
      document: { getElementById: () => box },
      localStorage: { getItem: (k: string) => ((k === 'keddy.calm' ? calm : seen) ? '1' : null) },
      matchMedia: () => ({ matches: false }),
      Path2D: class { constructor() { return noop as object; } },
      innerWidth: 390, innerHeight: 844, devicePixelRatio: 1,
      addEventListener: () => {},
      requestAnimationFrame: (f: (now: number) => void) => { frame = f; },
    };
    new Function(...Object.keys(env), readFileSync('src/intro/eye.js', 'utf8'))(...Object.values(env));
    for (let i = 1; i <= 250 && frame; i++) (frame as (now: number) => void)(i * 16);
    return { played: win.keddyIntro!.played(), animated: frame !== null };
  };
  it('ilk açılış baştan sona, sonraki açılış kısa hâliyle çizilir', () => {
    expect(play(false, false).played).toBeGreaterThan(3200);
    expect(play(true, false).played).toBeGreaterThan(700);
  });
  it('animasyonları azalt açıkken tek kare çizer, oynamaz', () => {
    expect(play(false, true)).toEqual({ played: 0, animated: false });
  });
});
