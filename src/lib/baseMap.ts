import L from 'leaflet';

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

/**
 * Haritaya sade vektör altlığı ekler (vapur hatları, raylar ve mekân simgeleri yok).
 * Kütüphane ayrı parça olarak yüklenir; ilk açılış hızlı kalır.
 * MapLibre 5: WebGL2 yoksa WebGL1'e düşer (6. sürüm WebGL1'de boş harita veriyordu).
 * Yine de çizemezse sade bir raster haritaya geçilir; ekran asla boş kalmaz.
 */
export function addBaseLayer(map: L.Map, alive: () => boolean) {
  const fallback = () => {
    if (!alive()) return;
    // OSM'nin kendi karoları çok ayrıntılı: soluk ve sıcak tonla sadeleştirilir (.raster-soft)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'raster-soft' }).addTo(map);
  };
  Promise.all([import('@maplibre/maplibre-gl-leaflet'), import('./mapStyle'), import('maplibre-gl/dist/maplibre-gl.css')])
    .then(([{ maplibreGL }, { SOFT_STYLE }]) => {
      if (!alive()) return;
      const gl = maplibreGL({ style: SOFT_STYLE, attributionControl: false } as Parameters<typeof maplibreGL>[0]);
      gl.addTo(map);
      if (!gl.getMaplibreMap()) throw new Error('no-gl');
    })
    .catch(fallback);
  map.attributionControl?.addAttribution(ATTRIBUTION);
}

/** İlçe ve büyük su adları (mahalle adı yok). Vektör ve yedek haritada aynı görünür. */
export function addPlaceLabels(map: L.Map, lang: 'tr' | 'en') {
  const group = L.layerGroup();
  import('../data/districts').then(({ MAP_LABELS }) => {
    for (const l of MAP_LABELS) {
      const text = (lang === 'en' && l.en) || l.name;
      L.marker([l.lat, l.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: `map-label map-label-${l.kind}`, html: `<span>${text}</span>`, iconSize: [0, 0] }),
      }).addTo(group);
    }
  });
  const sync = () => {
    const z = map.getZoom();
    const el = map.getContainer();
    el.classList.toggle('labels-far', z < 11);
    el.classList.toggle('labels-near', z >= 16);
  };
  map.on('zoomend', sync);
  sync();
  group.addTo(map);
  return group;
}
