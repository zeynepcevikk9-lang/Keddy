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

/** Harita İstanbul dışına kaymasın, tüm Marmara'yı gösterecek kadar uzaklaşmasın. */
export const ISTANBUL_BOUNDS = L.latLngBounds([40.75, 28.2], [41.4, 29.9]);
export const MIN_ZOOM = 11;
const MAJOR = ['Beyoğlu', 'Fatih', 'Kadıköy', 'Üsküdar', 'Beşiktaş'];
/** Harita ekranında üstte oyuncu+çip şeridi, altta kart/tepsi var: adlar bu alanlara yerleşmez. */
const INSET = { top: 118, bottom: 150 };

/**
 * İlçe ve büyük su adları (mahalle adı yok). Vektör ve yedek haritada aynı görünür.
 * Yakın zumda (sokak düzeyi) gizlenir; diğer zumlarda öncelik sırasıyla yerleştirilir ve
 * önceki bir adla çakışan ad gösterilmez (adlar asla üst üste binmez).
 */
export function addPlaceLabels(map: L.Map, lang: 'tr' | 'en') {
  const group = L.layerGroup();
  const placed: { marker: L.Marker; text: string; kind: 'district' | 'water' }[] = [];
  const layout = () => {
    const z = map.getZoom();
    const el = map.getContainer();
    el.classList.toggle('labels-far', z < 12);
    el.classList.toggle('labels-near', z >= 16);
    if (z >= 16) {
      for (const p of placed) p.marker.getElement()?.classList.add('map-label-hidden');
      return;
    }
    const size = map.getSize();
    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const font = z < 12 ? 11 : 13;
    for (const p of placed) {
      const pt = map.latLngToContainerPoint(p.marker.getLatLng());
      const w = p.text.length * font * (p.kind === 'water' ? 0.62 : 0.58) + 12;
      const h = font + 8;
      const b = { x0: pt.x - w / 2, y0: pt.y - h / 2, x1: pt.x + w / 2, y1: pt.y + h / 2 };
      // üstteki oyuncu/çip şeridi ve alttaki kart/tepsi alanı adları kapatmasın
      const off = b.x0 < 4 || b.y0 < INSET.top || b.x1 > size.x - 4 || b.y1 > size.y - INSET.bottom;
      const hit = boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
      const show = !off && !hit;
      if (show) boxes.push(b);
      p.marker.getElement()?.classList.toggle('map-label-hidden', !show);
    }
  };
  import('../data/districts').then(({ MAP_LABELS }) => {
    // Su adları önce (az ve büyük), sonra ilçeler listedeki sırayla (merkezdekiler önde).
    // Önce turistin bildiği ilçeler, sonra su adları, sonra diğer ilçeler.
    const major = (l: (typeof MAP_LABELS)[number]) => l.kind === 'district' && MAJOR.includes(l.name);
    const ordered = [
      ...MAP_LABELS.filter(major),
      ...MAP_LABELS.filter((l) => l.kind === 'water'),
      ...MAP_LABELS.filter((l) => l.kind === 'district' && !major(l)),
    ];
    for (const l of ordered) {
      const text = (lang === 'en' && l.en) || l.name;
      const marker = L.marker([l.lat, l.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: `map-label map-label-${l.kind}`, html: `<span>${text}</span>`, iconSize: [0, 0] }),
      }).addTo(group);
      placed.push({ marker, text, kind: l.kind });
    }
    layout();
  });
  map.on('zoomend moveend resize', layout);
  group.on('remove', () => map.off('zoomend moveend resize', layout));
  group.addTo(map);
  layout();
  return group;
}
