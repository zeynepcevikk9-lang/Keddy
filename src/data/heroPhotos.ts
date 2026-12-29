// Kapak alanlarının arkasındaki gerçek İstanbul fotoğrafları (ekranların saate göre değişen görselleri: sceneArt.ts).
// Eklemek için: fotoğrafı public/photos/ klasörüne (webp, en fazla ~1600 px genişlik) koy, aşağıya
// bir satır ekle ve lisansını CREDITS.md dosyasına yaz. Yalnızca hakları sana ait ya da serbest
// lisanslı (CC0 / CC BY / CC BY-SA / Unsplash / Pexels lisansı) fotoğraflar. Cami görünmesin.

export type HeroPhoto = {
  /** public/ altındaki yol, ör. 'photos/galata.webp' */
  src: string;
  /** ekran okuyucu için kısa açıklama */
  alt: { tr: string; en: string };
  /** fotoğrafın üstünde görünen yer adı (kartpostal etiketi) */
  place: { tr: string; en: string };
  /** CC lisansı gereği fotoğrafın köşesinde görünen kısa künye */
  credit: string;
  /** object-position: kırpılınca öne çıkacak nokta (ör. kulenin yeri) */
  focus?: string;
};

export const HERO_PHOTOS: HeroPhoto[] = [
  {
    src: 'photos/kiz-kulesi.webp',
    alt: {
      tr: 'Boğaz’ın ortasında Kız Kulesi, üstünde martılar; arkada uzakta Galata Kulesi',
      en: 'The Maiden’s Tower in the middle of the Bosphorus with gulls above; Galata Tower far behind',
    },
    place: { tr: 'Kız Kulesi · Üsküdar', en: 'Maiden’s Tower · Üsküdar' },
    credit: 'Foto: Arild Vågen · CC BY-SA 3.0',
    focus: '52% 62%',
  },
  {
    src: 'photos/galata-karakoy.webp',
    alt: {
      tr: 'Akşam güneşinde Karaköy rıhtımı, vapurlar ve tepede Galata Kulesi',
      en: 'Karaköy quay in the evening sun, ferries, and Galata Tower on the hill',
    },
    place: { tr: 'Galata Kulesi · Karaköy', en: 'Galata Tower · Karaköy' },
    credit: 'Foto: Arild Vågen · CC BY-SA 3.0',
    focus: '58% 45%',
  },
];

/** Sayfaya göre sabit bir fotoğraf seçer (her sayfa hep aynı manzarayı gösterir). */
export function heroPhoto(index = 0): HeroPhoto | null {
  return HERO_PHOTOS.length ? HERO_PHOTOS[Math.abs(index) % HERO_PHOTOS.length] : null;
}
