import type { ExpressionSpecification, LayerSpecification, Map as MapLibreMap, StyleSpecification, VectorSourceSpecification } from 'maplibre-gl';
import { MAP_LABELS } from '../data/districts';
import { mapLight } from './daylight';
import { ISTANBUL_RING } from '../data/istanbulBorder';

// Keddy harita stili (OpenFreeMap vektör karoları, OpenMapTiles şeması).
// Amaç: yumuşak ama OKUNUR bir şehir haritası. Sıcak taş rengi kara, sis grisi deniz,
// taş grisi parklar (yeşil yok), belirgin binalar, kenar çizgili yollar; mahalle, sokak ve bilinen yer adları.
// Bilerek yok: vapur/deniz hatları, ev numaraları, idari sınırlar, mağaza/kafe simgeleri.
// İlçe ve büyük deniz adlarını uygulama kendisi basar (baseMap.ts addPlaceLabels; yedek haritada da görünsün diye).

export type MapLang = 'tr' | 'en';

const C = {
  land: '#F0EAE0',
  residential: '#E9E1D5',
  water: '#B3BEC6',
  waterEdge: '#93A1AB',
  // Yeşil yok (marka kuralı): parklar ve korular yumuşak mavimsi gri, haritada yine ayrı seçilir.
  park: '#E6E3DC',
  wood: '#DEDBD4',
  grass: '#ECE8E0',
  sand: '#F2E3B6',
  hospital: '#F3E1DF',
  school: '#ECE8EC',
  building: '#E8E0D2',
  buildingEdge: '#D6C9B4',
  casing: '#CDBCA2',
  road: '#FFFFFF',
  primary: '#F6EEE2',
  primaryCasing: '#CDB39A',
  motorway: '#E6D2BC',
  motorwayCasing: '#B98F72',
  path: '#D3C2A6',
  rail: '#B7B0C6',
  ink: '#3A2A22',
  inkSoft: '#6E5C50',
  street: '#6C665C',
  waterText: '#5A6871',
  halo: '#FFFFFF',
};

/** Herkesin bildiği semtler: uzaktan da yazılır (OSM'deki adla birebir). Diğer resmî mahalleler yalnızca yakın zumda. */
const FAMOUS = [
  'Galata', 'Karaköy', 'Cihangir', 'Taksim', 'Tophane', 'Kasımpaşa', 'Nişantaşı', 'Teşvikiye', 'Pangaltı', 'Kurtuluş', 'Feriköy', 'Şişhane', 'Tünel', 'Çukurcuma', 'Kuledibi',
  'Ortaköy', 'Bebek', 'Arnavutköy', 'Kuruçeşme', 'Rumelihisarı', 'Emirgan', 'Yeniköy', 'Tarabya', 'Levent', 'Etiler', 'Dolmabahçe',
  'Balat', 'Fener', 'Ayvansaray', 'Eminönü', 'Sultanahmet', 'Sultan Ahmet', 'Kabataş', 'Maçka', 'Tarlabaşı', 'Asmalı Mescit', 'Firuzağa', 'Harbiye', 'Gümüşsuyu', 'Kumkapı', 'Samatya', 'Aksaray', 'Laleli', 'Beyazıt', 'Süleymaniye', 'Zeyrek', 'Cibali', 'Vefa', 'Cankurtaran', 'Sirkeci',
  'Moda', 'Yeldeğirmeni', 'Fenerbahçe', 'Caddebostan', 'Kızıltoprak', 'Göztepe', 'Erenköy', 'Suadiye', 'Bostancı', 'Haydarpaşa', 'Kadıköy',
  'Kuzguncuk', 'Çengelköy', 'Beylerbeyi', 'Kandilli', 'Salacak', 'Harem', 'Bağlarbaşı', 'Üsküdar', 'Anadoluhisarı', 'Kanlıca',
  'Yeşilköy', 'Florya', 'Hasköy', 'Eyüp', 'Büyükada', 'Heybeliada', 'Burgazada', 'Kınalıada',
];

/** Uzak zumda mahalle adı olarak yazılmaz: ilçeyle aynı adlı (ör. Esenyurt'taki Fatih Mah.) ya da yer belirtmeyen adlar yanıltır. */
const AMBIGUOUS = [...MAP_LABELS.filter((l) => l.kind === 'district').map((l) => l.name), 'Merkez'];
/** Birçok ilçede tekrarlanan mahalle adları: yer varsa yazılır, ayırt edici adlara öncelik verilir. */
const COMMON = ['Cumhuriyet', 'Atatürk', 'Hürriyet', 'İstiklal', 'İnönü', 'Zafer', 'Barış', 'Yenimahalle', 'Mehmet Akif', 'Mehmet Akif Ersoy', 'Yunus Emre', 'Yavuz Selim', 'Fevzi Çakmak', 'Mevlana', '19 Mayıs', '15 Temmuz'];

/** Uygulamanın kendi bastığı ilçe/su adlarının yeri: görünmez, yalnızca diğer yazıları uzak tutar (baseMap.ts doldurur). */
export const RESERVED_SOURCE = 'reserved-labels';

const FONT = { regular: ['Noto Sans Regular'], bold: ['Noto Sans Bold'], italic: ['Noto Sans Italic'] };

/** Seçili dilde yer adı: İngilizcede İngilizce ad varsa o, yoksa yerel (Türkçe) ad. */
export function nameField(lang: MapLang): ExpressionSpecification {
  return lang === 'en' ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']] : ['coalesce', ['get', 'name:tr'], ['get', 'name']];
}

/** Dil değişince text-field'ı güncellenecek katmanlar. */
export const LIGHT_LAYER = 'daylight';
export const LABEL_LAYERS = ['water-name', 'park-name', 'street-name', 'street-name-minor', 'poi-name', 'poi-name-minor', 'poi-landmark', 'place-quarter', 'place-neighbourhood-far', 'place-neighbourhood'];

/** Uygulama yalnızca İstanbul için: il sınırının dışındaki yer, sokak ve mekân adları (Gebze, Çorlu…) yazılmaz. */
const OUTSIDE_SOURCE = 'outside-istanbul';
const IN_ISTANBUL: ExpressionSpecification = ['within', { type: 'Polygon', coordinates: [ISTANBUL_RING] }];
const NAMED_LAYERS = ['place', 'transportation_name', 'poi'];
/** Büyük bir dikdörtgenden İstanbul'un çıkarılmış hâli: dışarısı tek renk boyanır. */
const OUTSIDE: GeoJSON.Feature<GeoJSON.Polygon> = {
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [[[24, 38], [34, 38], [34, 44], [24, 44], [24, 38]], ISTANBUL_RING] },
};

const notTunnel: ExpressionSpecification = ['!=', ['get', 'brunnel'], 'tunnel'];
const roadClass = (...c: string[]): ExpressionSpecification => ['all', ['in', ['get', 'class'], ['literal', c]], notTunnel];
const lineWidth = (stops: [number, number][]): ExpressionSpecification =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flat()] as ExpressionSpecification;

// Haritada gösterilen bilinen yer türleri ve renk noktaları (müze/tarihî yer kiremit, park gri-mavi, iskele/istasyon mavi).
// İbadet yerleri gösterilmez (uygulamanın görsel kuralı: cami/kilise simgesi yok).
const POI_CLASSES = ['attraction', 'museum', 'castle', 'monument', 'park', 'ferry_terminal', 'railway', 'harbor', 'zoo', 'stadium', 'library', 'theatre', 'art_gallery'];
const POI_COLOR: ExpressionSpecification = [
  'match',
  ['get', 'class'],
  ['attraction', 'museum', 'castle', 'monument', 'art_gallery', 'theatre'], '#98402B',
  ['park', 'zoo'], '#5A6590',
  ['ferry_terminal', 'harbor', 'railway'], '#64727A',
  '#8C93A8',
];
const POI_MAJOR = ['museum', 'castle', 'monument', 'ferry_terminal'];
/** Şehrin simgeleri: uzaktan (13.5) ve daha büyük yazılır. Adlar OSM'deki yazımla birebir. */
const LANDMARKS = [
  'Topkapı Sarayı', 'Yerebatan Sarnıcı', 'Galata Kulesi', 'Mısır Çarşısı', 'Kapalıçarşı', 'Kapali Carsi', 'Dolmabahçe Sarayı', 'Kız Kulesi',
  'Rumeli Hisarı', 'Rumelihisarı', 'Anadolu Hisarı', 'Beylerbeyi Sarayı', 'Haydarpaşa Garı', 'Pera Müzesi', 'İstanbul Modern Sanat Müzesi', 'Bozdoğan Su Kemeri',
  'Çırağan Sarayı', 'Yıldız Parkı', 'Gülhane Parkı', 'Emirgan Korusu', 'Taksim Meydanı', 'Sultanahmet Meydanı', 'Beyazıt Kulesi', 'Aya İrini Kilisesi', 'İstanbul Arkeoloji Müzeleri',
];
const notLandmark: ExpressionSpecification = ['!', ['in', ['get', 'name'], ['literal', LANDMARKS]]];
const poiFilter = (classes: string[]): ExpressionSpecification => [
  'all',
  // camiler başka sınıfla (müze, tarihî yer) işaretlenmiş olsa da yazılmaz
  ['!', ['in', 'Cami', ['get', 'name']]],
  ['!', ['in', 'Mescid', ['get', 'name']]],
  ['in', ['get', 'class'], ['literal', classes]],
  ['has', 'name'],
  ['!=', ['get', 'subclass'], 'viewpoint'],
  notLandmark,
];

/**
 * Bu dosyadaki minzoom/maxzoom değerleri HARİTA EKRANINDAKİ (Leaflet) zum düzeyidir.
 * maplibre-gl-leaflet 512 piksellik karo kullandığı için GL'nin zumu Leaflet'inkinden 1 eksiktir;
 * stil verilirken görünürlük sınırları buna göre 1 kaydırılır (çizgi/yazı boyutları GL zumuyla ayarlı kalır).
 */
const GL_ZOOM_OFFSET = 1;

export function softStyle(lang: MapLang): StyleSpecification {
  const style = buildStyle(lang);
  style.layers = style.layers.map((l) => ({
    ...l,
    ...(l.minzoom !== undefined ? { minzoom: Math.max(0, l.minzoom - GL_ZOOM_OFFSET) } : {}),
    ...(l.maxzoom !== undefined ? { maxzoom: l.maxzoom - GL_ZOOM_OFFSET } : {}),
    ...('source-layer' in l && l['source-layer'] && NAMED_LAYERS.includes(l['source-layer'])
      ? { filter: ['all', l.filter as ExpressionSpecification, IN_ISTANBUL] as ExpressionSpecification }
      : {}),
  }));
  return style;
}

const QUICK = 'taslak';
/** Taslakta çizilenler: kara, su, yeşil alan ve yollar. */
const QUICK_LAYERS = ['landuse', 'landcover', 'park', 'water', 'road-minor', 'road-major', 'road-motorway'];

/**
 * İlk çizim. Ayrıntılı karolar (bütün binalar, adlar) ekran başına 1 MB'ı aşıyor ve yavaş ağda harita o inene
 * kadar boş duruyordu. Önce 13. düzey karolarla (aynı alan için onda biri) kara, su ve yollar görünür.
 */
export function quickStyle(lang: MapLang): StyleSpecification {
  const style = softStyle(lang);
  const omt = style.sources.omt as VectorSourceSpecification;
  return {
    ...style,
    sources: { ...style.sources, [QUICK]: { ...omt, maxzoom: 13 } },
    layers: style.layers.slice(0, style.layers.findIndex((l) => l.id === LIGHT_LAYER) + 1).flatMap((l) => {
      if (!('source' in l) || l.source !== 'omt') return [l];
      return QUICK_LAYERS.includes(l.id) ? [{ ...l, id: `${QUICK}-${l.id}`, source: QUICK } as LayerSpecification] : [];
    }),
  };
}

/** Taslağın üstüne asıl haritayı ekler; o da inince taslağı kaldırır. */
export function addDetailLayers(map: MapLibreMap, lang: MapLang) {
  const { layers } = softStyle(lang);
  const light = layers.findIndex((l) => l.id === LIGHT_LAYER);
  layers.forEach((l, i) => {
    if (!map.getLayer(l.id)) map.addLayer(l, i < light ? OUTSIDE_SOURCE : undefined);
  });
  map.once('idle', () => {
    for (const id of QUICK_LAYERS) if (map.getLayer(`${QUICK}-${id}`)) map.removeLayer(`${QUICK}-${id}`);
    if (map.getSource(QUICK)) map.removeSource(QUICK);
  });
}

function buildStyle(lang: MapLang): StyleSpecification {
  const light = mapLight(new Date());
  const name = nameField(lang);
  const halo = { 'text-halo-color': C.halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.4 };
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      omt: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution:
          '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
      },
      [OUTSIDE_SOURCE]: { type: 'geojson', data: OUTSIDE },
      [RESERVED_SOURCE]: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': C.land } },
      {
        id: 'landuse',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landuse',
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'hospital', 'school', 'university', 'college', 'cemetery', 'stadium', 'pitch']]],
        paint: {
          'fill-color': ['match', ['get', 'class'], 'hospital', C.hospital, ['school', 'university', 'college'], C.school, ['cemetery', 'stadium', 'pitch'], C.grass, C.residential],
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 15, 1],
        },
      },
      {
        id: 'landcover',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland', 'sand']]],
        paint: { 'fill-color': ['match', ['get', 'class'], 'wood', C.wood, 'sand', C.sand, C.grass], 'fill-opacity': 0.85 },
      },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': C.park, 'fill-opacity': 0.95 } },
      {
        id: 'water',
        type: 'fill',
        source: 'omt',
        'source-layer': 'water',
        filter: notTunnel,
        paint: { 'fill-color': C.water },
      },
      {
        id: 'water-edge',
        type: 'line',
        source: 'omt',
        'source-layer': 'water',
        minzoom: 13,
        filter: notTunnel,
        paint: { 'line-color': C.waterEdge, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 17, 1.4], 'line-opacity': 0.7 },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'omt',
        'source-layer': 'waterway',
        minzoom: 14,
        paint: { 'line-color': C.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 18, 4] },
      },
      {
        id: 'building',
        type: 'fill',
        source: 'omt',
        'source-layer': 'building',
        minzoom: 15,
        paint: {
          'fill-color': C.building,
          'fill-outline-color': C.buildingEdge,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 0.9],
        },
      },
      {
        id: 'path',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 16,
        filter: roadClass('path', 'pedestrian', 'track'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.path, 'line-width': lineWidth([[15, 0.8], [19, 3]]), 'line-dasharray': [1.5, 1.5] },
      },
      {
        id: 'rail',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 13,
        filter: ['all', ['in', ['get', 'class'], ['literal', ['rail', 'transit']]], notTunnel],
        paint: { 'line-color': C.rail, 'line-width': lineWidth([[12, 0.6], [18, 2.4]]), 'line-dasharray': [3, 2] },
      },
      // Yol kenarları (casing) önce, dolgular sonra: yollar açık zeminde de seçilir.
      {
        id: 'road-minor-casing',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 14,
        filter: roadClass('minor', 'service'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.casing, 'line-width': lineWidth([[13, 0.8], [15, 3], [18, 14]]) },
      },
      {
        id: 'road-major-casing',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 10,
        filter: roadClass('primary', 'secondary', 'tertiary', 'trunk'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.primaryCasing, 'line-width': lineWidth([[10, 1.6], [14, 4.4], [18, 20]]) },
      },
      {
        id: 'road-motorway-casing',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 8,
        filter: roadClass('motorway'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.motorwayCasing, 'line-width': lineWidth([[8, 1.8], [14, 5.4], [18, 24]]) },
      },
      {
        id: 'road-minor',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 14,
        filter: roadClass('minor', 'service'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.road, 'line-width': lineWidth([[13, 0.4], [15, 2], [18, 11]]) },
      },
      {
        id: 'road-major',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 10,
        filter: roadClass('primary', 'secondary', 'tertiary', 'trunk'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.primary, 'line-width': lineWidth([[10, 0.9], [14, 3.1], [18, 16]]) },
      },
      {
        id: 'road-motorway',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 8,
        filter: roadClass('motorway'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': C.motorway, 'line-width': lineWidth([[8, 1.1], [14, 3.8], [18, 19]]) },
      },
      { id: 'outside-istanbul', type: 'fill', source: OUTSIDE_SOURCE, paint: { 'fill-color': C.land, 'fill-opacity': 0.8 } },
      // Günün ışığı (src/lib/daylight.ts): zemini hafifçe tonlar, üstündeki yazılara dokunmaz.
      { id: LIGHT_LAYER, type: 'background', paint: { 'background-color': light.color, 'background-opacity': light.opacity } },
      // ---- Yazılar ----
      {
        id: 'water-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'water_name',
        minzoom: 13,
        filter: ['in', ['get', 'class'], ['literal', ['lake', 'bay', 'river']]],
        layout: { 'text-field': name, 'text-font': FONT.italic, 'text-size': 13, 'text-letter-spacing': 0.08, 'text-max-width': 8 },
        paint: { 'text-color': C.waterText, 'text-halo-color': 'rgba(255,255,255,.7)', 'text-halo-width': 1 },
      },
      {
        id: 'street-name-minor',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'transportation_name',
        minzoom: 16,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'pedestrian']]],
        layout: {
          'symbol-placement': 'line',
          'text-field': name,
          'text-font': FONT.regular,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10.5, 18, 13.5],
          'text-max-angle': 30,
          'symbol-spacing': 320,
        },
        paint: { 'text-color': C.street, ...halo },
      },
      {
        id: 'street-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'transportation_name',
        minzoom: 14.5,
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk']]],
        layout: {
          'symbol-placement': 'line',
          'text-field': name,
          'text-font': FONT.regular,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10.5, 18, 13.5],
          'text-max-angle': 30,
          'symbol-spacing': 320,
        },
        paint: { 'text-color': C.street, ...halo },
      },
      {
        id: 'park-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'park',
        minzoom: 14,
        // denizi de kaplayan yönetim alanları (ör. Adalar Özel Çevre Koruma Bölgesi) park değildir
        filter: ['all', ['has', 'name'], ['!', ['in', 'Koruma Bölgesi', ['get', 'name']]]],
        layout: { 'text-field': name, 'text-font': FONT.italic, 'text-size': 12, 'text-max-width': 8, 'symbol-placement': 'point' },
        paint: { 'text-color': '#5A6590', ...halo },
      },
      // Mahalle adları: herkesin bildiği semtler erken ve belirgin. Resmî mahalleler de aynı zumda başlar ama küçük ve
      // seyrek yazılır; yoksa merkez dışında (ör. Küçükçekmece, Pendik) harita tamamen adsız kalır. Yakında hepsi yazılır.
      {
        id: 'place-neighbourhood-far',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 12.5,
        maxzoom: 15.5,
        filter: ['all', ['in', ['get', 'class'], ['literal', ['neighbourhood', 'quarter', 'suburb', 'village', 'hamlet']]], ['!', ['in', ['get', 'name'], ['literal', [...FAMOUS, ...AMBIGUOUS]]]]],
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 11, 14.5, 12],
          'text-letter-spacing': 0.04,
          'text-max-width': 7,
          'text-padding': ['interpolate', ['linear'], ['zoom'], 11.5, 26, 14.5, 12],
          'symbol-sort-key': ['+', ['coalesce', ['get', 'rank'], 50], ['case', ['in', ['get', 'name'], ['literal', COMMON]], 100, 0]],
        },
        paint: { 'text-color': '#69718B', 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.8 },
      },
      {
        id: 'place-neighbourhood',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 15.5,
        filter: ['all', ['in', ['get', 'class'], ['literal', ['neighbourhood', 'quarter', 'suburb', 'village', 'hamlet']]], ['!', ['in', ['get', 'name'], ['literal', FAMOUS]]]],
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15.5, 11, 18, 13],
          'text-letter-spacing': 0.04,
          'text-max-width': 7,
          'text-padding': 10,
        },
        paint: { 'text-color': '#7B8299', 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.8 },
      },
      {
        id: 'place-quarter',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 12.5,
        filter: ['all', ['in', ['get', 'class'], ['literal', ['neighbourhood', 'quarter', 'suburb', 'village', 'town', 'hamlet']]], ['in', ['get', 'name'], ['literal', FAMOUS]]],
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 12.5, 12.5, 15, 15, 18, 17],
          'text-letter-spacing': 0.05,
          'text-max-width': 8,
          'text-padding': 6,
        },
        paint: { 'text-color': C.ink, 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 2.2 },
      },
      // Bilinen yerler: şehrin simgeleri büyük yazıyla (karoda varsa 13.5'ten), müze/tarihî yapı/iskele 16'dan; gezilecek yer, park, istasyon, ibadet yeri ve diğerleri 17'den.
      {
        id: 'poi-dot-minor',
        type: 'circle',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 17,
        filter: poiFilter(POI_CLASSES.filter((c) => !POI_MAJOR.includes(c))),
        paint: { 'circle-radius': 4.5, 'circle-color': POI_COLOR, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 },
      },
      {
        id: 'poi-name-minor',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 17,
        filter: poiFilter(POI_CLASSES.filter((c) => !POI_MAJOR.includes(c))),
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 13],
          'text-anchor': 'left',
          'text-offset': [0.75, 0],
          'text-max-width': 9,
          'text-justify': 'left',
        },
        paint: { 'text-color': POI_COLOR, ...halo },
      },
      {
        id: 'poi-dot',
        type: 'circle',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 16,
        filter: poiFilter(POI_MAJOR),
        paint: { 'circle-radius': 4.5, 'circle-color': POI_COLOR, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 },
      },
      {
        id: 'poi-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 16,
        filter: poiFilter(POI_MAJOR),
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 13],
          'text-anchor': 'left',
          'text-offset': [0.75, 0],
          'text-max-width': 9,
          'text-justify': 'left',
        },
        paint: { 'text-color': POI_COLOR, ...halo },
      },
      {
        id: 'poi-landmark-dot',
        type: 'circle',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 13.5,
        filter: ['in', ['get', 'name'], ['literal', LANDMARKS]],
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.5, 4.5, 17, 7], 'circle-color': '#98402B', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2.5 },
      },
      {
        id: 'poi-landmark',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'poi',
        minzoom: 13.5,
        filter: ['in', ['get', 'name'], ['literal', LANDMARKS]],
        layout: {
          'text-field': name,
          'text-font': FONT.bold,
          'text-size': ['interpolate', ['linear'], ['zoom'], 13.5, 12, 17, 15],
          'text-anchor': 'left',
          'text-offset': [0.85, 0],
          'text-max-width': 9,
          'text-justify': 'left',
        },
        paint: { 'text-color': '#A34735', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2, 'text-halo-blur': 0.4 },
      },
      // En üstte: yerleşimde ilk sırayı alır, böylece mahalle/sokak adları ilçe adlarının üstüne binmez.
      {
        id: 'reserved-labels',
        type: 'symbol',
        source: RESERVED_SOURCE,
        layout: { 'text-field': ['get', 'text'], 'text-font': FONT.bold, 'text-size': 14, 'text-letter-spacing': 0.05, 'text-max-width': 40, 'text-padding': 6, 'text-allow-overlap': true },
        paint: { 'text-opacity': 0 },
      },
    ],
  };
}
