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
} satisfies Record<string, PlacePhoto>;

export type PhotoKey = keyof typeof PHOTOS;

/** Semt (guide.ts HOODS) → fotoğraf */
export const HOOD_PHOTOS: Partial<Record<string, PhotoKey>> = {
  galata: 'galata-karakoy',
  karakoy: 'galata-karakoy',
  uskudar: 'kiz-kulesi',
  balat: 'balat',
};

/** Fotoğraf köşesi (photoSpots.ts) → fotoğraf; yoksa semtinin fotoğrafı */
export const SPOT_PHOTOS: Partial<Record<string, PhotoKey>> = {
  salacak: 'kiz-kulesi',
};

/** Rota (guide.ts ROUTES) → fotoğraf; yoksa semtinin fotoğrafı */
export const ROUTE_PHOTOS: Partial<Record<string, PhotoKey>> = {
  'two-continents': 'kiz-kulesi',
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
