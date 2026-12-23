# Görsel kaynakları ve lisanslar

- İstanbul silüeti, martılar, dalgalar, logo ve ikonlar: bu projede çizildi (`src/lib/bosphorus.ts`, `src/lib/skyline.ts`, `src/lib/logo.ts`).
- Uygulamadaki kedi fotoğrafları kullanıcıların kendi çektiği fotoğraflardır.
- Kapak fotoğrafları (`public/photos/`, `src/data/heroPhotos.ts`). Her ikisi de Wikimedia Commons'tan,
  kırpılıp (camiler kadraj dışında bırakıldı) küçültülerek WebP'ye çevrildi. Değiştirilmiş hâlleri de aynı
  lisansla (CC BY-SA 3.0) paylaşılır. Uygulamada fotoğrafın köşesinde künye görünür.
  - `kiz-kulesi.webp`: "Kız Kulesi Mars 2013", Arild Vågen, CC BY-SA 3.0,
    https://commons.wikimedia.org/wiki/File:K%C4%B1z_Kulesi_Mars_2013.jpg
  - `galata-karakoy.webp`: "Karaköy Mars 2013", Arild Vågen, CC BY-SA 3.0,
    https://commons.wikimedia.org/wiki/File:Karak%C3%B6y_Mars_2013.jpg
  - `kedi-sahil.webp`: "Cat sunbathing by the water in Istanbul", Cbogsin, CC BY-SA 4.0,
    https://commons.wikimedia.org/wiki/File:Cat_sunbathing_by_the_water_in_Istanbul.jpg
  - `kedi-kirmizi-kapi.webp`: "A Calico Cat Resting Beside a Red Door in Istanbul, Türkiye", SAEEDALZBAIDI, CC BY-SA 4.0,
    https://commons.wikimedia.org/wiki/File:A_Calico_Cat_Resting_Beside_a_Red_Door_in_Istanbul,_T%C3%BCrkiye.jpg
  - Lisanslar: https://creativecommons.org/licenses/by-sa/3.0/ ve https://creativecommons.org/licenses/by-sa/4.0/
- Semt, fotoğraf köşesi ve rota kartlarının fotoğrafları (`src/data/placePhotos.ts`). Yeni yer fotoğrafları
  `public/photos/places/` klasörüne girer ve her biri buraya başlık, yazar, lisans ve Commons adresiyle yazılır
  (test: `src/data/placePhotos.test.ts`). Şimdilik yukarıdaki kapak fotoğrafları kullanılıyor:
  - `galata-karakoy.webp`: Galata ve Karaköy semtleri, Galata Kulesi ve Kamondo köşeleri, Galata/Karaköy rotaları.
  - `kiz-kulesi.webp`: Üsküdar semti, Salacak köşesi, Üsküdar rotaları ve Eminönü → Kadıköy vapur rotası.
  - `balat.webp` (`places/`): "Balat houses", Antoloji, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Balat_houses.jpg
    (kırpıldı, küçültüldü, WebP'ye çevrildi). Balat semti, Balat köşesi, Fener–Balat ve Kariye rotaları.
  - Fotoğrafı henüz olmayan kartlar, o yerin ilçesinin kartpostal resmini gösterir (`src/lib/postcardArt.ts`, bu projede çizildi).

# Veriler

- Veteriner listesi (`src/data/vets.ts`) ve İstanbul il sınırı (`src/data/istanbulBorder.ts`): © OpenStreetMap katkıcıları,
  ODbL 1.0, https://www.openstreetmap.org/copyright

# Yazılım ve modeller

- Kedi kontrolü modeli (`public/models/cat-check/`): MobileNetV2 1.0/224 (ImageNet), Google, Apache 2.0,
  https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json . Ağırlıklar 8 bite indirildi.
- TensorFlow.js (`@tensorflow/tfjs-core`, `tfjs-converter`, `tfjs-backend-webgl`), Apache 2.0.
