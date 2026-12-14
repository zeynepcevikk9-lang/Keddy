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
