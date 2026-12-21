import { describe, expect, it } from 'vitest';
import { directionsUrl, isApplePlatform } from '../src/lib/directions';

describe('yol tarifi', () => {
  it('Google Haritalar yürüyüş bağlantısı', () => {
    expect(directionsUrl({ lat: 41.025612345, lng: 29.0155 }, false)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=41.02561,29.01550&travelmode=walking',
    );
  });
  it('Apple Haritalar yürüyüş bağlantısı', () => {
    expect(directionsUrl({ lat: 41.0256, lng: 29.0155 }, true)).toBe('https://maps.apple.com/?daddr=41.02560,29.01550&dirflg=w');
  });
  it('iPhone ve dokunmatik iPad Apple sayılır', () => {
    expect(isApplePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isApplePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isApplePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isApplePlatform('Mozilla/5.0 (Linux; Android 15)', 5)).toBe(false);
  });
});
