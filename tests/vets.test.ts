import { describe, expect, it } from 'vitest';
import { vetsUrl } from '../src/lib/vets';

describe('yakındaki veterinerler bağlantısı', () => {
  it('Google Haritalar aramayı konumun etrafında açar', () => {
    expect(vetsUrl({ lat: 41.043212, lng: 29.00911 }, false)).toBe('https://www.google.com/maps/search/veteriner/@41.04321,29.00911,15z');
  });
  it('Apple Haritalar arama merkezini sll ile alır', () => {
    expect(vetsUrl({ lat: 41.0432, lng: 29.0091 }, true)).toBe('https://maps.apple.com/?q=veteriner&sll=41.04320,29.00910&z=15');
  });
  it('konum yoksa İstanbul geneli açılır', () => {
    const g = vetsUrl(null, false);
    expect(g).toContain('@41.02560,28.97440,12z');
    expect(decodeURIComponent(g)).toContain('veteriner İstanbul');
    expect(vetsUrl(null, true)).toContain('sll=41.02560,28.97440&z=12');
  });
  it('artık OpenStreetMap aramasına (görünümü yok sayan) gitmez', () => {
    expect(vetsUrl({ lat: 41, lng: 29 }, false)).not.toContain('openstreetmap.org/search');
  });
});
