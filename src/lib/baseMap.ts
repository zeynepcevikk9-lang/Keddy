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
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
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
