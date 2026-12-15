// Kapak ve başlık alanlarının arkasındaki gerçek İstanbul fotoğrafları.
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

/**
 * Giriş ekranı fotoğrafları: ilki ana kapak (telefonda üstte, masaüstünde sol yarı),
 * diğerleri masaüstünde küçük kartpostallar.
 */
export const GATE_PHOTOS: HeroPhoto[] = [
  {
    src: 'photos/kedi-sahil.webp',
    alt: {
      tr: 'Marmara kıyısında taşların üstünde gözlerini kısıp güneşlenen siyah beyaz bir sokak kedisi',
      en: 'A black-and-white street cat sunbathing with half-closed eyes on the rocks by the Sea of Marmara',
    },
    place: { tr: 'Marmara kıyısı · İstanbul', en: 'Sea of Marmara shore · Istanbul' },
    credit: 'Foto: Cbogsin · CC BY-SA 4.0',
    focus: '32% 60%',
  },
  {
    src: 'photos/kedi-kirmizi-kapi.webp',
    alt: { tr: 'Kırmızı bir kapının önünde basamakta uzanan üç renkli kedi', en: 'A calico cat lying on a step in front of a red door' },
    place: { tr: 'Kırmızı kapı', en: 'The red door' },
    credit: 'Foto: SAEEDALZBAIDI · CC BY-SA 4.0',
    focus: '50% 80%',
  },
  {
    src: 'photos/kiz-kulesi.webp',
    alt: { tr: 'Boğaz’da Kız Kulesi', en: 'The Maiden’s Tower on the Bosphorus' },
    place: { tr: 'Kız Kulesi', en: 'Maiden’s Tower' },
    credit: 'Foto: Arild Vågen · CC BY-SA 3.0',
    focus: '52% 50%',
  },
];

/** Sayfaya göre sabit bir fotoğraf seçer (her sayfa hep aynı manzarayı gösterir). */
export function heroPhoto(index = 0): HeroPhoto | null {
  return HERO_PHOTOS.length ? HERO_PHOTOS[Math.abs(index) % HERO_PHOTOS.length] : null;
}
