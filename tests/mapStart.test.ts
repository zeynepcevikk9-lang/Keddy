import { describe, expect, it } from 'vitest';
import { startView, usableView } from '../src/lib/mapStart';
import { ISTANBUL_CENTER } from '../src/lib/geo';

describe('harita açılışı', () => {
  it('kedi yoksa Galata, sokak düzeyinde', () => {
    expect(startView([])).toEqual({ ...ISTANBUL_CENTER, z: 15 });
  });
  it('en çok kedinin bir arada olduğu semte açılır', () => {
    const v = startView([{ lat: 40.87, lng: 29.3 }, { lat: 40.988, lng: 29.025 }, { lat: 40.989, lng: 29.027 }]);
    expect(v.lat).toBeCloseTo(40.9885, 3);
    expect(v.lng).toBeCloseTo(29.026, 3);
  });
  it('uzakta kalmış görünüm geri açılmaz, yakın olan korunur', () => {
    expect(usableView({ lat: 40.87, lng: 29.3, z: 11 })).toBeNull();
    expect(usableView({ lat: 40.99, lng: 29.03, z: 16 })?.z).toBe(16);
    expect(usableView({ lat: 39.9, lng: 32.8, z: 16 })).toBeNull();
    expect(usableView(null)).toBeNull();
  });
});
