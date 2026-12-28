import L from 'leaflet';
import type { GeoJSONSource } from 'maplibre-gl';

import { mapLight } from './daylight';

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

/**
 * Haritaya sade vektör altlığı ekler (vapur hatları, raylar ve mekân simgeleri yok).
 * Kütüphane ayrı parça olarak yüklenir; ilk açılış hızlı kalır.
 * MapLibre 5: WebGL2 yoksa WebGL1'e düşer (6. sürüm WebGL1'de boş harita veriyordu).
 * Yine de çizemezse sade bir raster haritaya geçilir; ekran asla boş kalmaz.
 */

/** Aramada gösterilen OpenMapTiles POI sınıfları (dükkânlar hariç). */
const SEARCH_POI_CLASSES = new Set([
  'attraction', 'museum', 'art_gallery', 'castle', 'monument', 'park', 'garden', 'zoo', 'beach', 'viewpoint',
  'ferry_terminal', 'harbor', 'railway', 'bus', 'library', 'college', 'theatre', 'cinema', 'music', 'stadium',
  'cafe', 'restaurant', 'bakery', 'ice_cream', 'fast_food', 'bar', 'town_hall', 'veterinary', 'lodging',
]);
export type NamedFeature = { name: string; kind: 'place' | 'poi' | 'street'; lat: number; lng: number };
/** addPlaceLabels'ın ekrana bastığı ilçe/su adları; vektör altlık mahalle adlarını bunların üstüne yazmaz. */
const LABELS_EVENT = 'keddy:labels';
type PlacedLabel = { text: string; lat: number; lng: number };
export type BaseLayer = {
  setLang: (lang: 'tr' | 'en') => void;
  /** Günün ışığını şu ana göre tazeler (yalnızca vektör haritada). */
  refreshLight: () => void;
  /** Haritada şu an yüklü karolardaki mahalle, yer ve sokak adları (çevrimdışı arama için). */
  names: () => NamedFeature[];
};

const TILES = 'https://tiles.openfreemap.org/planet';
/**
 * Harita kütüphanesi inerken açılıştaki yerin taslak karolarını (13. düzey, 1-4 dosya) tarayıcı önbelleğine alır.
 * Yalnızca hız içindir: olmazsa harita aynı karoları kendisi ister.
 */
async function warmTiles(map: L.Map) {
  const z = Math.min(13, Math.max(0, Math.floor(map.getZoom() - 1)));
  const b = map.getBounds();
  const [url] = ((await (await fetch(TILES)).json()) as { tiles: string[] }).tiles;
  const a = map.project(b.getNorthWest(), z).divideBy(256).floor();
  const c = map.project(b.getSouthEast(), z).divideBy(256).floor();
  for (let x = a.x; x <= c.x; x++)
    for (let y = a.y; y <= c.y; y++) void fetch(url.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`)).then((r) => r.arrayBuffer(), () => {});
}

export function addBaseLayer(map: L.Map, alive: () => boolean, lang: 'tr' | 'en' = 'tr'): BaseLayer {
  let current = lang;
  let apply: ((l: 'tr' | 'en') => void) | null = null;
  let light: (() => void) | null = null;
  let names: (() => NamedFeature[]) | null = null;
  let reserved: PlacedLabel[] = [];
  let reserve: (() => void) | null = null;
  map.on(LABELS_EVENT, (e) => {
    reserved = (e as unknown as { labels: PlacedLabel[] }).labels;
    reserve?.();
  });
  const fallback = () => {
    if (!alive()) return;
    // OSM'nin kendi karoları (kendi yazılarıyla); hafifçe ısıtılır ama okunurluğu korunur (.raster-soft)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'raster-soft' }).addTo(map);
  };
  void warmTiles(map).catch(() => {});
  Promise.all([import('./liveGlLayer'), import('./mapStyle'), import('maplibre-gl/dist/maplibre-gl.css')])
    .then(([{ LiveGlLayer }, { quickStyle, addDetailLayers, nameField, LABEL_LAYERS, LIGHT_LAYER, RESERVED_SOURCE }]) => {
      if (!alive()) return;
      const gl = new LiveGlLayer({ style: quickStyle(current), attributionControl: false } as L.LeafletMaplibreGLOptions);
      gl.addTo(map);
      const glMap = gl.getMaplibreMap();
      if (!glMap) throw new Error('no-gl');
      let detailed = false;
      const addDetail = () => {
        if (detailed || !alive() || !glMap.getLayer(LIGHT_LAYER)) return;
        detailed = true;
        addDetailLayers(glMap, current);
      };
      glMap.once('idle', addDetail);
      // Taslak gecikse de ayrıntı bekletilmez.
      glMap.once('style.load', () => window.setTimeout(addDetail, 8000));
      reserve = () => {
        const source = glMap.getSource<GeoJSONSource>(RESERVED_SOURCE);
        source?.setData({
          type: 'FeatureCollection',
          features: reserved.map((p) => ({ type: 'Feature', properties: { text: p.text }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })),
        });
      };
      if (glMap.getSource(RESERVED_SOURCE)) reserve();
      else glMap.once('style.load', () => reserve?.());
      light = () => {
        if (!glMap.getLayer(LIGHT_LAYER)) return;
        const { color, opacity } = mapLight(new Date());
        glMap.setPaintProperty(LIGHT_LAYER, 'background-color', color);
        glMap.setPaintProperty(LIGHT_LAYER, 'background-opacity', opacity);
      };
      apply = (l) => {
        if (!glMap.isStyleLoaded()) {
          glMap.once('styledata', () => apply?.(l));
          return;
        }
        for (const id of LABEL_LAYERS) if (glMap.getLayer(id)) glMap.setLayoutProperty(id, 'text-field', nameField(l));
      };
      names = () => {
        const out: NamedFeature[] = [];
        const layers: [string, NamedFeature['kind']][] = [['place', 'place'], ['poi', 'poi'], ['transportation_name', 'street']];
        for (const [sourceLayer, kind] of layers) {
          for (const f of glMap.querySourceFeatures('omt', { sourceLayer })) {
            const name = f.properties?.name;
            if (typeof name !== 'string' || !name) continue;
            // Dükkânlar (kuaför, butik, market…) aramayı kalabalıklaştırıyordu; yalnızca gezilecek/buluşulacak yerler.
            if (kind === 'poi' && !SEARCH_POI_CLASSES.has(String(f.properties?.class ?? ''))) continue;
            const g = f.geometry;
            const c =
              g.type === 'Point' ? g.coordinates
              : g.type === 'LineString' ? g.coordinates[Math.floor(g.coordinates.length / 2)]
              : g.type === 'MultiLineString' ? g.coordinates[0][Math.floor(g.coordinates[0].length / 2)]
              : null;
            if (c) out.push({ name, kind, lng: c[0], lat: c[1] });
          }
        }
        return out;
      };
    })
    .catch(fallback);
  map.attributionControl?.setPrefix(false).addAttribution(ATTRIBUTION);
  return {
    setLang: (l) => {
      if (l === current) return;
      current = l;
      apply?.(l);
    },
    refreshLight: () => light?.(),
    names: () => {
      try {
        return names?.() ?? [];
      } catch {
        return [];
      }
    },
  };
}

/**
 * Haritayı kapatır. Leaflet, zum geçişi ya da pencere boyutlandırması sürerken kapatılan haritaya
 * 200-250 ms sonra yine de dokunup hata veriyordu; önce bekleyen işler iptal edilir.
 */
export function closeMap(map: L.Map) {
  const inner = map as unknown as { _animatingZoom: boolean; _sizeTimer?: number };
  inner._animatingZoom = false;
  window.clearTimeout(inner._sizeTimer);
  map.remove();
}

/** İstanbul ilinin uçları: Silivri'nin batısı, Şile'nin doğusu, Adalar'ın güneyi, Karadeniz kıyısı. */
export const CITY = { west: 27.97, east: 29.96, south: 40.8, north: 41.59 };
/** Kenarda bırakılan pay (px): yanlarda az; üstte arama şeridi, altta kedi listesi ve menü. */
const FIT = { x: 10, top: 112, bottom: 230 };

/**
 * En uzak zum: İstanbul'un tamamı (Silivri'den Şile'ye) ekrana sığar, daha fazla küçülmez.
 * Sabit 11'di; telefonda ilin genişliğinin ancak sekizde biri görünüyordu.
 */
export function farthestZoom(width: number, height: number): number {
  const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  const w = (256 * (CITY.east - CITY.west)) / 360;
  const h = 256 * (merc(CITY.north) - merc(CITY.south));
  const z = Math.log2(Math.min(Math.max(width - 2 * FIT.x, 200) / w, Math.max(height - FIT.top - FIT.bottom, 200) / h));
  return Math.min(11, Math.floor(z * 100) / 100);
}

/** En uzak zumu harita alanının boyuna göre ayarlar (telefon yan dönünce, pencere büyüyünce de). */
export function keepCityZoom(map: L.Map) {
  const fit = () => {
    const { x, y } = map.getSize();
    if (x && y) map.setMinZoom(farthestZoom(x, y));
  };
  fit();
  map.on('resize', fit);
}

/**
 * Harita İstanbul dışına kaymasın. En uzakta ekrana bu alanın ortası gelir: güneydeki pay, ilin alttaki kedi
 * listesinin üstünde kalmasını sağlar; ayrıca Kartal ya da Tuzla'ya bakarken harita kendiliğinden kuzeye kaymaz.
 */
export const PAN_BOUNDS = L.latLngBounds([40.42, 27.91], [41.55, 30.02]);
/**
 * İki parmakla küçültme/büyütme. zoomSnap 0: harita parmağın bıraktığı yerde kalır (tam sayıya yuvarlarken
 * küçük hareketler geri sıçrıyordu). bounceAtZoomLimits: en uzakta daha da küçültmeye çalışınca harita
 * esneyip başka yere kaymaz, olduğu yerde durur.
 */
export const PINCH_OPTIONS: L.MapOptions = { zoomSnap: 0, bounceAtZoomLimits: false };

/** +/- düğmesi: tam zumlara gider. */
export function zoomStep(from: number, dir: 1 | -1, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(from + dir)));
}

/**
 * +/- düğmeleri için: Leaflet, zum geçişi sürerken gelen dokunuşları yok sayıyordu. Burada art arda
 * dokunuşlar birikir, geçiş bitince kalan yol gidilir.
 */
export function zoomButtons(map: L.Map): (dir: 1 | -1) => void {
  let target: number | null = null;
  const busy = () => (map as unknown as { _animatingZoom?: boolean })._animatingZoom === true;
  map.on('zoomend', () => {
    if (target === null) return;
    if (Math.abs(map.getZoom() - target) < 0.01) target = null;
    else map.setZoom(target);
  });
  // Kullanıcı parmağıyla araya girerse bekleyen adım iptal olur.
  map.on('dragstart', () => (target = null));
  map.getContainer().addEventListener('touchstart', () => (target = null), { passive: true });
  return (dir) => {
    target = zoomStep(target ?? map.getZoom(), dir, map.getMinZoom(), map.getMaxZoom());
    if (!busy()) map.setZoom(target);
  };
}
const MAJOR = ['Beyoğlu', 'Fatih', 'Kadıköy', 'Üsküdar', 'Beşiktaş'];
/** Harita ekranında üstte oyuncu+çip şeridi, altta kart/tepsi var: adlar bu alanlara yerleşmez. */
const INSET = { top: 112, bottom: 130 };

/** Kartpostalı kazanılmış ilçe: adının yanında, uzaktan bakınca görünen altın pul. */
export type WonSeal = { gold: boolean; label: string; onClick: () => void };
/** Bu zumdan uzakta kazanılan ilçelerin pulları görünür, kediler küçük noktaya döner; ikisi bir arada kalabalık yapmaz. */
export const FAR_ZOOM = 14;
const SEAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v18H4z" class="ws-paper"/><path d="M7 6h10v9H7z" class="ws-art"/><path d="M8.5 15v-3.2L8 8.6l2 1.2h4l2-1.2-.5 3.2V15z" class="ws-cat"/></svg>';

/**
 * İlçe ve büyük su adları (mahalle adı yok). Vektör ve yedek haritada aynı görünür.
 * Yakın zumda (sokak düzeyi) gizlenir; diğer zumlarda öncelik sırasıyla yerleştirilir ve
 * önceki bir adla çakışan ad gösterilmez (adlar asla üst üste binmez).
 */
export function addPlaceLabels(map: L.Map, lang: 'tr' | 'en', won: Map<string, WonSeal> = new Map()) {
  const group = L.layerGroup();
  const placed: { marker: L.Marker; text: string; kind: 'district' | 'water'; won: boolean }[] = [];
  let sent = '';
  /** Görünen adları altlığa bildirir (yalnızca değiştiyse). */
  const announce = (labels: PlacedLabel[]) => {
    const key = JSON.stringify(labels);
    if (key === sent) return;
    sent = key;
    map.fire(LABELS_EVENT, { labels });
  };
  const layout = () => {
    const z = map.getZoom();
    const el = map.getContainer();
    el.classList.toggle('labels-far', z < 12);
    el.classList.toggle('map-far', z < FAR_ZOOM);
    el.classList.toggle('labels-near', z >= 16);
    if (z >= 16) {
      for (const p of placed) p.marker.getElement()?.classList.add('map-label-hidden');
      announce([]);
      return;
    }
    const size = map.getSize();
    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    // Zum/konum düğmeleri, harita künyesi ve alttaki kartın altına ad yazılmasın.
    const cr = el.getBoundingClientRect();
    for (const c of document.querySelectorAll('.map-zoom, .fab-locate, .leaflet-control-attribution, .screen-map .sheet, .nearby-tray, .map-tip')) {
      const r = c.getBoundingClientRect();
      if (r.width) boxes.push({ x0: r.left - cr.left - 4, y0: r.top - cr.top - 4, x1: r.right - cr.left + 4, y1: r.bottom - cr.top + 4 });
    }
    const shown: PlacedLabel[] = [];
    const font = z < 12 ? 12 : 14;
    for (const p of placed) {
      const at = p.marker.getLatLng();
      const pt = map.latLngToContainerPoint(at);
      const w = p.text.length * font * (p.kind === 'water' ? 0.68 : 0.64) + 10 + (p.won && z < FAR_ZOOM ? 44 : 0);
      const h = p.won && z < FAR_ZOOM ? 28 : font + 6;
      // Önce tam yerinde dene; doluysa biraz yukarı ya da aşağı kaydır (sıkışık ilçeler de görünsün).
      let dy: number | null = null;
      for (const cand of [0, -h, h, -1.6 * h, 1.6 * h]) {
        const b = { x0: pt.x - w / 2, y0: pt.y + cand - h / 2, x1: pt.x + w / 2, y1: pt.y + cand + h / 2 };
        // üstteki oyuncu/çip şeridi ve alttaki kart/tepsi alanı adları kapatmasın
        const off = b.x0 < 4 || b.y0 < INSET.top || b.x1 > size.x - 4 || b.y1 > size.y - INSET.bottom;
        if (off) continue;
        if (boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)) continue;
        boxes.push(b);
        dy = cand;
        break;
      }
      if (dy !== null) {
        const c = dy ? map.containerPointToLatLng([pt.x, pt.y + dy]) : at;
        shown.push({ text: p.text, lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5) });
      }
      const el = p.marker.getElement();
      el?.classList.toggle('map-label-hidden', dy === null);
      const span = el?.firstElementChild as HTMLElement | null;
      if (span) span.style.marginTop = dy ? `${Math.round(dy)}px` : '';
    }
    announce(shown);
  };
  // Parmak kalkmadan da yeni bölgenin adları gelsin: sürüklerken seyrek aralıkla yeniden yerleştir.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const whileDragging = () => {
    timer ??= setTimeout(() => {
      timer = undefined;
      layout();
    }, 150);
  };
  let gone = false;
  import('../data/districts').then(({ MAP_LABELS }) => {
    if (gone) return; // adlar yüklenirken harita kapandı ya da dil değişti
    // Önce kazandığın ilçeler, sonra turistin bildiği ilçeler, sonra diğer ilçeler (listedeki sırayla), en son su adları:
    // yer darsa su adı ilçe adına yer açar.
    const major = (l: (typeof MAP_LABELS)[number]) => l.kind === 'district' && MAJOR.includes(l.name);
    const mine = (l: (typeof MAP_LABELS)[number]) => l.kind === 'district' && won.has(l.name);
    const ordered = [
      ...MAP_LABELS.filter(mine),
      ...MAP_LABELS.filter((l) => major(l) && !mine(l)),
      ...MAP_LABELS.filter((l) => l.kind === 'district' && !major(l) && !mine(l)),
      ...MAP_LABELS.filter((l) => l.kind === 'water'),
    ];
    for (const l of ordered) {
      const text = (lang === 'en' && l.en) || l.name;
      const seal = l.kind === 'district' ? won.get(l.name) : undefined;
      const marker = L.marker([l.lat, l.lng], {
        interactive: !!seal,
        keyboard: !!seal,
        title: seal?.label,
        zIndexOffset: seal ? 400 : 0,
        icon: L.divIcon({
          className: `map-label map-label-${l.kind}${seal ? ` won${seal.gold ? ' gold' : ''}` : ''}`,
          html: `<span>${seal ? SEAL : ''}${text}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(group);
      if (seal) marker.on('click', seal.onClick);
      placed.push({ marker, text, kind: l.kind, won: !!seal });
    }
    layout();
  });
  map.on('zoomend moveend resize', layout);
  map.on('drag', whileDragging);
  group.on('remove', () => {
    gone = true;
    clearTimeout(timer);
    map.off('zoomend moveend resize', layout);
    map.off('drag', whileDragging);
  });
  group.addTo(map);
  layout();
  return group;
}
