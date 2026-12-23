import { describe, expect, it } from 'vitest';
import { insideIstanbul } from '../src/data/istanbulBorder';
import { DISTRICTS } from '../src/data/istanbulDistricts';
import { VETS } from '../src/data/vets';
import { districtCenter, nearestVets, vetsUrl, vetUrl } from '../src/lib/vets';

describe('yakındaki veterinerler', () => {
  it('listedeki her klinik İstanbul içinde, telefonu aranabilir', () => {
    expect(VETS.length).toBeGreaterThan(150);
    for (const v of VETS) {
      expect(insideIstanbul(v), v.name).toBe(true);
      if (v.phone) expect(v.phone, v.name).toMatch(/^(\+90\d{10}|444\d{4})$/);
    }
  });
  it('yakından uzağa sıralar ve her ilçede sonuç verir', () => {
    for (const d of DISTRICTS) {
      const near = nearestVets(districtCenter(d), VETS);
      expect(near.length, d.name).toBeGreaterThanOrEqual(4);
      expect(near.map((v) => v.m)).toEqual(near.map((v) => v.m).sort((a, b) => a - b));
      expect(near.some((v) => v.always), d.name).toBe(true);
    }
  });
  it('harita bağlantısı konumu değil, klinik ve ilçe adını gönderir', () => {
    const v = nearestVets({ lat: 40.9822, lng: 29.0235 }, VETS)[0];
    expect(v.name).toBe('Friends Moda Veteriner Polikliniği');
    for (const apple of [true, false]) {
      const url = decodeURIComponent(vetUrl(v, apple));
      expect(url).toContain('Friends Moda Veteriner Polikliniği, Kadıköy, İstanbul');
      expect(url + vetsUrl('Kadıköy', apple)).not.toMatch(/\d{2}\.\d{3}/);
    }
    expect(vetsUrl('Kadıköy', false)).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    expect(vetsUrl('Kadıköy', true)).toMatch(/^https:\/\/maps\.apple\.com\/\?q=/);
  });
});

describe('İstanbul sınırı', () => {
  it('39 ilçenin merkezi içeride, komşu iller dışarıda', () => {
    for (const d of DISTRICTS) expect(insideIstanbul(districtCenter(d)), d.name).toBe(true);
    for (const [name, lat, lng] of [['Gebze', 40.8028, 29.4307], ['Çayırova', 40.8265, 29.3725], ['Çorlu', 41.1592, 27.8], ['Çerkezköy', 41.2856, 27.9995], ['Yalova', 40.655, 29.277]] as const)
      expect(insideIstanbul({ lat, lng }), name).toBe(false);
  });
});
