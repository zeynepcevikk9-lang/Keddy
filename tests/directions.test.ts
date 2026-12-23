import { describe, expect, it } from 'vitest';
import { directionsUrl, isApplePlatform, nearbyPlace } from '../src/lib/directions';
import { approxDistance, snapToCell } from '../src/lib/geo';
import { areaIsAddress } from '../src/lib/textFilter';

const cats = [
  { lat: 41.0256, lng: 29.0155 }, // Üsküdar
  { lat: 41.0257, lng: 28.9741 }, // Galata
  { lat: 40.9871, lng: 29.0251 }, // Moda
  { lat: 41.35, lng: 28.3 }, // bilinen yer yok
].map(snapToCell);

describe('yol tarifi', () => {
  it('bağlantıda koordinat ya da açık adres yok', () => {
    for (const c of cats)
      for (const apple of [true, false]) {
        const url = decodeURIComponent(directionsUrl(nearbyPlace(c), apple));
        expect(url).not.toMatch(/\d{2}[.,]\d{2,}/);
        expect(url).toContain('İstanbul');
        expect(areaIsAddress(nearbyPlace(c).query)).toBe(false);
      }
  });
  it('yakında bilinen yer varsa ona, yoksa ilçeye', () => {
    expect(nearbyPlace({ lat: 41.0255, lng: 29.0155 })).toEqual({ name: 'Üsküdar', query: 'Üsküdar, İstanbul' });
    expect(nearbyPlace(cats[1]).query).toContain('Beyoğlu, İstanbul');
    expect(nearbyPlace(cats[3]).query.split(', ')).toHaveLength(2);
    const near = { lat: cats[3].lat + 0.003, lng: cats[3].lng };
    expect(nearbyPlace(cats[3], [{ name: 'Gül Sokak', ...cats[3] }, { name: 'Örnek Mahallesi', ...near }]).name).toBe('Örnek Mahallesi');
  });
  it('Google ve Apple yürüyüş bağlantısı', () => {
    expect(directionsUrl(nearbyPlace(cats[0]), false)).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=[^&]+&travelmode=walking$/);
    expect(directionsUrl(nearbyPlace(cats[0]), true)).toMatch(/^https:\/\/maps\.apple\.com\/\?daddr=[^&]+&dirflg=w$/);
  });
  it('uzaklık yaklaşık gösterilir', () => {
    expect(approxDistance(40)).toBeNull();
    expect(approxDistance(199)).toBeNull();
    expect(approxDistance(260)).toBe('~300 m');
    expect(approxDistance(980)).toBe('~1.0 km');
    expect(approxDistance(1234)).toBe('~1.2 km');
  });
  it('iPhone ve dokunmatik iPad Apple sayılır', () => {
    expect(isApplePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isApplePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isApplePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isApplePlatform('Mozilla/5.0 (Linux; Android 15)', 5)).toBe(false);
  });
});
