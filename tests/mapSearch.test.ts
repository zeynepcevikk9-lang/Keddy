import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, it } from 'vitest';
import { LABEL_LAYERS, softStyle } from '../src/lib/mapStyle';
import { fold, mergeResults, searchLocal, searchTiles } from '../src/lib/placeSearch';

describe('harita araması', () => {
  it('Türkçe harfleri sadeleştirir', () => {
    expect(fold('Üsküdar')).toBe('uskudar');
    expect(fold('  KADIKÖY ')).toBe('kadikoy');
    expect(fold('İstiklâl')).toBe('istiklal');
  });

  it('ilçe ve semtleri Türkçe harfsiz yazımla da bulur', () => {
    expect(searchLocal('uskudar', 'tr')[0]).toMatchObject({ label: 'Üsküdar' });
    const moda = searchLocal('moda', 'tr');
    expect(moda[0]).toMatchObject({ label: 'Moda', kind: 'hood' });
    expect(moda.every((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng))).toBe(true);
  });

  it('tek harfle arama yapmaz', () => {
    expect(searchLocal('m', 'tr')).toEqual([]);
  });

  it('kedileri adıyla bulur', () => {
    const cats = [{ id: 'c1', name: 'Pamuk', area: 'Galata', lat: 41.02, lng: 28.97 }];
    expect(searchLocal('pam', 'tr', cats)[0]).toMatchObject({ kind: 'cat', catId: 'c1' });
  });

  it('aynı yerin iki kaynaktan gelen sonucu bir kez görünür', () => {
    const local = searchLocal('galata kulesi', 'tr');
    const dup = { id: 'o1', kind: 'place' as const, label: 'Galata Kulesi', lat: local[0].lat + 0.001, lng: local[0].lng, zoom: 17 };
    expect(mergeResults(local, [dup]).filter((r) => fold(r.label) === 'galata kulesi')).toHaveLength(1);
  });

  it('haritadaki adlarda cadde ve mahalle işletmelerden önce gelir', () => {
    const r = searchTiles('istik', [
      { name: 'İstiklal Kebap', kind: 'poi', lat: 41.03, lng: 28.98 },
      { name: 'İstiklal Caddesi', kind: 'street', lat: 41.034, lng: 28.978 },
      { name: 'İstiklal Caddesi', kind: 'street', lat: 41.035, lng: 28.977 },
    ]);
    expect(r.map((x) => x.label)).toEqual(['İstiklal Caddesi', 'İstiklal Kebap']);
    expect(r[0].kind).toBe('street');
  });
});

describe('yalnızca İstanbul', () => {
  it('haritadaki İstanbul dışı adlar aramada çıkmaz', () => {
    const r = searchTiles('merkez', [
      { name: 'Merkez Gebze', kind: 'place', lat: 40.8028, lng: 29.4307 },
      { name: 'Merkez Mahallesi', kind: 'place', lat: 41.06, lng: 28.98 },
    ]);
    expect(r.map((x) => x.label)).toEqual(['Merkez Mahallesi']);
  });

  it('yer, sokak ve mekân adları il sınırıyla süzülür', () => {
    for (const l of softStyle('tr').layers)
      if ('source-layer' in l && ['place', 'transportation_name', 'poi'].includes(l['source-layer'] ?? '')) expect(JSON.stringify(l.filter), l.id).toContain('"within"');
  });
});

describe('harita stili', () => {
  it('geçerli bir MapLibre stili', () => {
    for (const lang of ['tr', 'en'] as const) expect(validateStyleMin(softStyle(lang))).toEqual([]);
  });

  it('dil değişince güncellenen katmanların hepsi stilde var', () => {
    const ids = new Set(softStyle('tr').layers.map((l) => l.id));
    for (const id of LABEL_LAYERS) expect(ids.has(id)).toBe(true);
  });

  it('merkez dışında da adsız kalmaz: resmî mahalle adları ilçe adları seyrekleşince (zum 13) başlar', () => {
    const layers = softStyle('tr').layers;
    const far = layers.find((l) => l.id === 'place-neighbourhood-far')!;
    const near = layers.find((l) => l.id === 'place-neighbourhood')!;
    expect(far.minzoom! + 1).toBeLessThanOrEqual(13); // GL zumu = Leaflet zumu - 1
    expect(far.maxzoom).toBe(near.minzoom); // arada boşluk yok
  });

  it('yer adları için yazı tipi kaynağı tanımlı', () => {
    expect(softStyle('tr').glyphs).toMatch(/\{fontstack\}/);
  });
});

describe('ibadet yerleri', () => {
  it('haritadaki adlardan gelen cami sonuçları gösterilmez', () => {
    const r = searchTiles('nusretiye', [
      { name: 'Nusretiye Camii', kind: 'poi', lat: 41.02, lng: 28.98 },
      { name: 'Nusretiye Caddesi', kind: 'street', lat: 41.02, lng: 28.98 },
    ]);
    expect(r.map((x) => x.label)).toEqual(['Nusretiye Caddesi']);
  });

  it('stilde cami adı ve ibadet yeri sınıfı yok', () => {
    const json = JSON.stringify(softStyle('tr'));
    expect(json).not.toContain('place_of_worship');
    expect(json).not.toMatch(/Camii/);
  });
});
