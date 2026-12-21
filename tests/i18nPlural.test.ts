import { describe, expect, it } from 'vitest';
import { singularEn, translate } from '../src/i18n';

describe('İngilizce tekil/çoğul', () => {
  it('1 ile tekil, diğer sayılarla çoğul', () => {
    expect(translate('en', 'home.catsOnMap', { n: 1 })).toBe('1 cat on the map');
    expect(translate('en', 'home.catsOnMap', { n: 2 })).toBe('2 cats on the map');
    expect(translate('en', 'home.catsOnMap', { n: 11 })).toBe('11 cats on the map');
    expect(translate('tr', 'home.catsOnMap', { n: 1 })).toBe('Haritada 1 kedi');
  });
  it('sıfatlı ve -ies biten çoğullar', () => {
    expect(singularEn('1 more days to go')).toBe('1 more day to go');
    expect(singularEn('1 replies')).toBe('1 reply');
    expect(singularEn('21 cats, 0.1 points, 1 cats')).toBe('21 cats, 0.1 points, 1 cat');
  });
});
