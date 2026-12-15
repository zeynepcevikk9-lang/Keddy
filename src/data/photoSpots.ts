// Kedilerle fotoğraf çekmek için İstanbul'un bilinen kartpostal köşeleri.
// Yalnızca herkesin bildiği, haritada doğrulanabilir yerler; konumlar yaklaşık (meydan/sokak ortası).
// Kedilerin orada olacağının garantisi yok: ipuçları genel fotoğraf ve nezaket önerileridir.
import type { LatLng } from '../lib/geo';

type Txt = { tr: string; en: string };

export type PhotoSpot = LatLng & {
  id: string;
  name: Txt;
  /** Passport/semt kimliği (guide.ts HOODS ile aynı) */
  hood: string;
  /** Karede ne var */
  frame: Txt;
  /** En iyi ışık */
  light: 'morning' | 'afternoon' | 'sunset';
  /** Kartın arka plan tonu */
  hue: string;
};

export const PHOTO_SPOTS: PhotoSpot[] = [
  {
    id: 'galata-tower',
    name: { tr: 'Galata Kulesi önü', en: 'In front of Galata Tower' },
    hood: 'galata',
    lat: 41.0256,
    lng: 28.9742,
    frame: { tr: 'Kuleyi arkana al, kediyi önündeki taş basamaklarda yakala.', en: 'Put the tower behind you and catch a cat on the stone steps in front.' },
    light: 'morning',
    hue: '#2E6FA8',
  },
  {
    id: 'kamondo',
    name: { tr: 'Kamondo Merdivenleri', en: 'Camondo Stairs' },
    hood: 'karakoy',
    lat: 41.0237,
    lng: 28.9738,
    frame: { tr: 'Kıvrılan merdivenler ve basamakta güneşlenen bir kedi: klasik İstanbul karesi.', en: 'Curving stairs and a cat sunbathing on a step: a classic Istanbul shot.' },
    light: 'afternoon',
    hue: '#B8574A',
  },
  {
    id: 'balat-houses',
    name: { tr: 'Balat’ın renkli evleri', en: 'Balat’s colourful houses' },
    hood: 'balat',
    lat: 41.0306,
    lng: 28.9468,
    frame: { tr: 'Rengârenk cepheler ve pencere önünde uyuklayan kediler.', en: 'Bright façades and cats napping on window sills.' },
    light: 'morning',
    hue: '#C9822F',
  },
  {
    id: 'cihangir',
    name: { tr: 'Cihangir sokakları', en: 'Cihangir’s side streets' },
    hood: 'cihangir',
    lat: 41.0316,
    lng: 28.9826,
    frame: { tr: 'Kafe önleri, kapı eşikleri ve mama kapları: mahallenin kedileri burada.', en: 'Café fronts, doorsteps and food bowls: the neighbourhood cats hang out here.' },
    light: 'afternoon',
    hue: '#6B5BA8',
  },
  {
    id: 'salacak',
    name: { tr: 'Salacak sahili, Kız Kulesi manzarası', en: 'Salacak shore, Maiden’s Tower view' },
    hood: 'uskudar',
    lat: 41.0204,
    lng: 29.0058,
    frame: { tr: 'Kız Kulesi ve tarihî yarımada arkada, sahil taşında bir kedi.', en: 'The Maiden’s Tower and the old city behind a cat on the sea wall.' },
    light: 'sunset',
    hue: '#D9704F',
  },
  {
    id: 'moda',
    name: { tr: 'Moda sahili', en: 'Moda seafront' },
    hood: 'moda',
    lat: 40.9819,
    lng: 29.0253,
    frame: { tr: 'Çimlerde ve kayalıklarda kediler, arkada denizin üstünde gün batımı.', en: 'Cats on the lawns and rocks, with the sunset over the sea behind.' },
    light: 'sunset',
    hue: '#2A3E91',
  },
  {
    id: 'kadikoy-pier',
    name: { tr: 'Kadıköy iskelesi', en: 'Kadıköy ferry pier' },
    hood: 'kadikoy',
    lat: 40.9925,
    lng: 29.0238,
    frame: { tr: 'Vapur, martılar ve iskele kedisi aynı karede.', en: 'A ferry, gulls and a pier cat in one frame.' },
    light: 'afternoon',
    hue: '#1F4E9C',
  },
  {
    id: 'ortakoy',
    name: { tr: 'Ortaköy meydanı', en: 'Ortaköy square' },
    hood: 'ortakoy',
    lat: 41.0475,
    lng: 29.0268,
    frame: { tr: 'Arkada Boğaz Köprüsü, önde rıhtımda bir kedi.', en: 'The Bosphorus Bridge behind, a cat on the quay in front.' },
    light: 'sunset',
    hue: '#A8436E',
  },
];

/** Konuma göre en yakından uzağa; konum yoksa liste sırası. */
export function spotsNear(me: LatLng | null, dist: (a: LatLng, b: LatLng) => number): { spot: PhotoSpot; meters?: number }[] {
  if (!me) return PHOTO_SPOTS.map((spot) => ({ spot }));
  return PHOTO_SPOTS.map((spot) => ({ spot, meters: Math.round(dist(me, spot)) })).sort((a, b) => a.meters - b.meters);
}
