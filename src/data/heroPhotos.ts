// Kapak ve başlık alanlarının arkasındaki gerçek İstanbul fotoğrafları.
// Eklemek için: fotoğrafı public/photos/ klasörüne (webp, en fazla ~1600 px genişlik) koy, aşağıya
// bir satır ekle ve lisansını CREDITS.md dosyasına yaz. Yalnızca hakları sana ait ya da serbest
// lisanslı (CC0 / Unsplash / Pexels lisansı) fotoğraflar.
// Liste boşken arkada çizim silüet (Galata, Kız Kulesi, vapur, Boğaz) görünür.

export type HeroPhoto = {
  /** public/ altındaki yol, ör. 'photos/galata.webp' */
  src: string;
  /** ekran okuyucu için kısa açıklama */
  alt: { tr: string; en: string };
};

export const HERO_PHOTOS: HeroPhoto[] = [];
