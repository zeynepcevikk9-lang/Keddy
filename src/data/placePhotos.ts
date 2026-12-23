// Semt, fotoğraf köşesi ve rota kartlarının gerçek İstanbul fotoğrafları.
// Eklemek için: fotoğrafı public/photos/places/<ad>.webp olarak koy (~900 px genişlik, < 120 KB),
// aşağıda PHOTOS'a bir kayıt ekle, ilgili semt/köşe/rota kimliğine bağla ve CREDITS.md'ye yaz.
// Yalnızca serbest lisanslı (CC0 / CC BY / CC BY-SA) fotoğraflar. Cami (kubbe/minare) görünmesin,
// yüzü seçilen insanlar ana konu olmasın.
//
// Çözümleme sırası: köşe/rota için önce kendi fotoğrafı, yoksa semtinin fotoğrafı.
// Hiçbiri yoksa kart düz pastel zemine (Scene) düşer.

import type { WalkRoute } from './guide';
import type { PhotoSpot } from './photoSpots';

type Txt = { tr: string; en: string };

export type PlacePhoto = {
  /** public/ altındaki yol, ör. 'photos/places/balat.webp' */
  src: string;
  /** ekran okuyucu için kısa açıklama */
  alt: Txt;
  /** CC lisansı gereği fotoğrafın köşesinde görünen kısa künye: "Foto: <Yazar> · <Lisans>" */
  credit: string;
  /** object-position: kırpılınca öne çıkacak nokta */
  focus?: string;
};

/** Fotoğraf kataloğu (dosya başına bir kayıt). */
export const PHOTOS = {
  'galata-karakoy': {
    src: 'photos/galata-karakoy.webp',
    alt: {
      tr: 'Karaköy rıhtımında vapurlar, tepede Galata Kulesi',
      en: 'Ferries at the Karaköy quay, Galata Tower on the hill',
    },
    credit: 'Foto: Arild Vågen · CC BY-SA 3.0',
    focus: '57% 40%',
  },
  'kiz-kulesi': {
    src: 'photos/kiz-kulesi.webp',
    alt: {
      tr: 'Boğaz’ın ortasında Kız Kulesi, arkada Galata',
      en: 'The Maiden’s Tower in the Bosphorus, Galata behind',
    },
    credit: 'Foto: Arild Vågen · CC BY-SA 3.0',
    focus: '52% 66%',
  },
  balat: {
    src: 'photos/places/balat.webp',
    alt: {
      tr: 'Balat’ta yan yana renkli cumbalı evler',
      en: 'Colourful bay-windowed houses side by side in Balat',
    },
    credit: 'Foto: Antoloji · CC BY-SA 4.0',
    focus: '50% 45%',
  },
  'kadikoy-iskele': {
    src: 'photos/places/kadikoy-iskele.webp',
    alt: { tr: 'Kadıköy’ün eski vapur iskelesi binası, önünde deniz', en: 'Kadıköy’s old ferry pier building by the water' },
    credit: 'Foto: CeeGee · CC BY-SA 4.0',
    focus: '50% 55%',
  },
  'kadikoy-kedi': {
    src: 'photos/places/kadikoy-kedi.webp',
    alt: { tr: 'Kadıköy’de bir arabanın üstünde dinlenen tekir kedi', en: 'A tabby cat resting on a car in Kadıköy' },
    credit: 'Foto: Kadı · CC BY 3.0',
    focus: '50% 40%',
  },
  'moda-iskele': {
    src: 'photos/places/moda-iskele.webp',
    alt: { tr: 'Denizin üstündeki Moda iskelesi', en: 'Moda pier standing in the sea' },
    credit: 'Foto: HalitBaris · CC BY-SA 4.0',
    focus: '45% 50%',
  },
  'moda-sahil': {
    src: 'photos/places/moda-sahil.webp',
    alt: { tr: 'Moda sahili ve iskele, sakin deniz', en: 'Moda seafront and pier on a calm sea' },
    credit: 'Foto: Özgür Arda Bayram · CC BY-SA 4.0',
    focus: '60% 50%',
  },
  'kalamis': {
    src: 'photos/places/kalamis.webp',
    alt: { tr: 'Kalamış sahilinde kayalar ve yat limanı', en: 'Rocks and the marina on the Kalamış shore' },
    credit: 'Foto: Çokiyi · CC BY-SA 4.0',
    focus: '50% 60%',
  },
  'kadikoy-mural': {
    src: 'photos/places/kadikoy-mural.webp',
    alt: { tr: 'Kadıköy’de bir binanın yanında büyük duvar resmi', en: 'A large mural on a building side in Kadıköy' },
    credit: 'Foto: Sebnem Gulfidan · CC BY 2.0',
    focus: '40% 45%',
  },
  'ortakoy-evler': {
    src: 'photos/places/ortakoy-evler.webp',
    alt: { tr: 'Ortaköy meydanında renkli evler ve kafeler', en: 'Colourful houses and cafés on Ortaköy square' },
    credit: 'Foto: Jorge Franganillo · CC BY 4.0',
    focus: '50% 50%',
  },
  'ortakoy-iskele': {
    src: 'photos/places/ortakoy-iskele.webp',
    alt: { tr: 'Denizden Ortaköy iskelesi ve meydan', en: 'Ortaköy pier and square seen from the water' },
    credit: 'Foto: Canercangul · CC BY-SA 4.0',
    focus: '50% 60%',
  },
  'ortakoy-cadde': {
    src: 'photos/places/ortakoy-cadde.webp',
    alt: { tr: 'Ortaköy’de bir sokak, arkada Boğaz Köprüsü', en: 'A street in Ortaköy with the Bosphorus Bridge behind' },
    credit: 'Foto: Ollios · CC BY-SA 3.0',
    focus: '45% 45%',
  },
  'bebek': {
    src: 'photos/places/bebek.webp',
    alt: { tr: 'Bebek sahilinde bir bisiklet ve Boğaz', en: 'A bicycle on the Bebek waterfront, Bosphorus behind' },
    credit: 'Foto: Furkan Akkurt · CC BY-SA 4.0',
    focus: '45% 55%',
  },
  'cihangir-kedi': {
    src: 'photos/places/cihangir-kedi.webp',
    alt: { tr: 'Cihangir’de bir antikacının kapısında oturan kedi', en: 'A cat sitting in an antique shop doorway in Cihangir' },
    credit: 'Foto: Jwslubbock · CC BY-SA 4.0',
    focus: '55% 80%',
  },
  'cukurcuma': {
    src: 'photos/places/cukurcuma.webp',
    alt: { tr: 'Akşam Çukurcuma Caddesi, arkada Galata Kulesi', en: 'Çukurcuma street at dusk, Galata Tower behind' },
    credit: 'Foto: Jokesolid · CC BY-SA 4.0',
    focus: '50% 55%',
  },
  'sultanahmet-kedi': {
    src: 'photos/places/sultanahmet-kedi.webp',
    alt: { tr: 'Sultanahmet Meydanı yakınında bankta uyuyan kedi', en: 'A cat asleep on a bench near Sultanahmet Square' },
    credit: 'Foto: Jakub Hałun · CC BY 4.0',
    focus: '60% 50%',
  },
  'topkapi-avlu': {
    src: 'photos/places/topkapi-avlu.webp',
    alt: { tr: 'Topkapı Sarayı’nın ağaçlı birinci avlusu', en: 'The tree-lined first courtyard of Topkapı Palace' },
    credit: 'Foto: Yair Haklai · CC BY-SA 4.0',
    focus: '50% 55%',
  },
  'topkapi-kedi': {
    src: 'photos/places/topkapi-kedi.webp',
    alt: { tr: 'Topkapı Sarayı bahçesinde bankta yatan kedi', en: 'A cat lying on a bench in the Topkapı Palace gardens' },
    credit: 'Foto: Tim Adams · CC BY 2.0',
    focus: '40% 50%',
  },
  'kapalicarsi': {
    src: 'photos/places/kapalicarsi.webp',
    alt: { tr: 'Kapalıçarşı’nın renkli dükkânlarla dolu koridoru', en: 'A Grand Bazaar aisle lined with colourful shops' },
    credit: 'Foto: Jorge Franganillo · CC BY 4.0',
    focus: '60% 45%',
  },
  'pierre-loti': {
    src: 'photos/places/pierre-loti.webp',
    alt: { tr: 'Pierre Loti tepesinden Haliç manzarası', en: 'The Golden Horn seen from Pierre Loti hill' },
    credit: 'Foto: Kurmanbek · CC BY-SA 4.0',
    focus: '40% 55%',
  },
  'buyukada-kedi': {
    src: 'photos/places/buyukada-kedi.webp',
    alt: { tr: 'Büyükada’da kırmızı bir duvarın önünde oturan tekir kedi', en: 'A tabby cat sitting by a red wall on Büyükada' },
    credit: 'Foto: Maurice Flesier · CC BY-SA 4.0',
    focus: '50% 40%',
  },
  'dolmabahce': {
    src: 'photos/places/dolmabahce.webp',
    alt: { tr: 'Dolmabahçe Sarayı’nın süslü saltanat kapısı', en: 'The ornate imperial gate of Dolmabahçe Palace' },
    credit: 'Foto: Julian Lupyan · CC0',
    focus: '50% 60%',
  },
} satisfies Record<string, PlacePhoto>;

export type PhotoKey = keyof typeof PHOTOS;

/** Semt (guide.ts HOODS) → fotoğraf */
export const HOOD_PHOTOS: Partial<Record<string, PhotoKey>> = {
  galata: 'galata-karakoy',
  karakoy: 'galata-karakoy',
  uskudar: 'kiz-kulesi',
  balat: 'balat',
  sultanahmet: 'sultanahmet-kedi',
  cihangir: 'cihangir-kedi',
  kadikoy: 'kadikoy-kedi',
  moda: 'moda-iskele',
  ortakoy: 'ortakoy-evler',
};

/** Fotoğraf köşesi (photoSpots.ts) → fotoğraf; yoksa semtinin fotoğrafı */
export const SPOT_PHOTOS: Partial<Record<string, PhotoKey>> = {
  salacak: 'kiz-kulesi',
  'kadikoy-pier': 'kadikoy-iskele',
  moda: 'moda-sahil',
  ortakoy: 'ortakoy-iskele',
};

/** Rota (guide.ts ROUTES) → fotoğraf; yoksa semtinin fotoğrafı */
export const ROUTE_PHOTOS: Partial<Record<string, PhotoKey>> = {
  'two-continents': 'kiz-kulesi',
  peninsula: 'topkapi-avlu',
  'topkapi-sirkeci': 'topkapi-kedi',
  bazaars: 'kapalicarsi',
  'cihangir-cukurcuma': 'cukurcuma',
  'kadikoy-murals': 'kadikoy-mural',
  'moda-kalamis': 'kalamis',
  'besiktas-ortakoy': 'ortakoy-cadde',
  'ortakoy-bebek': 'bebek',
  'dolmabahce-besiktas': 'dolmabahce',
  'eyup-pierre-loti': 'pierre-loti',
  buyukada: 'buyukada-kedi',
};

function pick(key: PhotoKey | undefined): PlacePhoto | null {
  return key ? PHOTOS[key] : null;
}

export function hoodPhoto(id: string | undefined): PlacePhoto | null {
  return id ? pick(HOOD_PHOTOS[id]) : null;
}

export function spotPhoto(spot: Pick<PhotoSpot, 'id' | 'hood'>): PlacePhoto | null {
  return pick(SPOT_PHOTOS[spot.id]) ?? hoodPhoto(spot.hood);
}

export function routePhoto(route: Pick<WalkRoute, 'id' | 'hood'>): PlacePhoto | null {
  return pick(ROUTE_PHOTOS[route.id]) ?? hoodPhoto(route.hood);
}

/** Uygulamanın BASE_URL'i ile birleştirilmiş adres. */
export function photoUrl(p: PlacePhoto): string {
  return import.meta.env.BASE_URL + p.src;
}
