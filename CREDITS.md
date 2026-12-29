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
  - `kadikoy-iskele.webp` (`places/`): "KadıköyOldFerryPier", CeeGee, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Kad%C4%B1k%C3%B6yOldFerryPier.jpg
    (Kadıköy iskelesi köşesi).
  - `kadikoy-kedi.webp` (`places/`): "Kadıköy Kedisi cropped", Kadı, CC BY 3.0, https://commons.wikimedia.org/wiki/File:Kad%C4%B1k%C3%B6y_Kedisi_cropped.jpg
    (Kadıköy semti ve Kadıköy rotaları).
  - `moda-iskele.webp` (`places/`): "2021 09 15 Moda Iskelesi", HalitBaris, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:2021_09_15_Moda_Iskelesi.jpg
    (Moda semti, Kadıköy–Moda rotası).
  - `moda-sahil.webp` (`places/`): "Moda İskelesi-2 31.10.2025", Özgür Arda Bayram, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Moda_%C4%B0skelesi-2_31.10.2025.jpg
    (Moda sahili köşesi).
  - `kalamis.webp` (`places/`): "Kalamış sahilden yat limanı 01", Çokiyi, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Kalam%C4%B1%C5%9F_sahilden_yat_liman%C4%B1_01.jpg
    (Moda–Kalamış rotası).
  - `kadikoy-mural.webp` (`places/`): "A Mural in Kadıköy in Istanbul", Sebnem Gulfidan, CC BY 2.0, https://commons.wikimedia.org/wiki/File:A_Mural_in_Kad%C4%B1k%C3%B6y_in_Istanbul.jpg
    (Kadıköy duvar resimleri rotası).
  - `ortakoy-evler.webp` (`places/`): "Istanbul - Ortaköy - 2025", Jorge Franganillo, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_-_Ortak%C3%B6y_-_2025.jpg
    (Ortaköy semti).
  - `ortakoy-iskele.webp` (`places/`): "Beşiktaş - Ortaköy Pier - 20230401153433", Canercangul, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Be%C5%9Fikta%C5%9F_-_Ortak%C3%B6y_Pier_-_20230401153433.jpg
    (Ortaköy meydanı köşesi).
  - `ortakoy-cadde.webp` (`places/`): "Ortaköy Cadde", Ollios, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Ortak%C3%B6y_Cadde.JPG
    (Beşiktaş–Ortaköy rotası).
  - `bebek.webp` (`places/`): "Bicycle on Bebek waterfront Istanbul 2021", Furkan Akkurt, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Bicycle_on_Bebek_waterfront_Istanbul_2021.jpg
    (Ortaköy–Bebek rotası).
  - `cihangir-kedi.webp` (`places/`): "Cat sits in the doorway of an antique shop in Cihanghir, Istanbul", Jwslubbock, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Cat_sits_in_the_doorway_of_an_antique_shop_in_Cihanghir%2C_Istanbul.jpg
    (Cihangir semti ve köşesi).
  - `cukurcuma.webp` (`places/`): "Çukurcuma Caddesi with Galata tower", Jokesolid, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:%C3%87ukurcuma_Caddesi_with_Galata_tower.jpg
    (Cihangir–Çukurcuma rotası).
  - `sultanahmet-kedi.webp` (`places/`): "Cat on a bench near Sultanahmet Meydanı, Istanbul, 20260605 0902 0926", Jakub Hałun, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Cat_on_a_bench_near_Sultanahmet_Meydan%C4%B1%2C_Istanbul%2C_20260605_0902_0926.jpg
    (Sultanahmet semti ve sakin Sultanahmet rotası).
  - `topkapi-avlu.webp` (`places/`): "First Courtyard (Topkapı Palace)", Yair Haklai, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:First_Courtyard_%28Topkap%C4%B1_Palace%29.jpg
    (Tarihi yarımada rotası).
  - `topkapi-kedi.webp` (`places/`): "Topkapı-Palast, Dritter Hof, Sitzbank im Gartenbereich", Tim Adams, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Topkap%C4%B1-Palast%2C_Dritter_Hof%2C_Sitzbank_im_Gartenbereich.jpg
    (Topkapı–Sirkeci rotası).
  - `kapalicarsi.webp` (`places/`): "Istanbul - Grand Bazaar (55106527962)", Jorge Franganillo, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_-_Grand_Bazaar_%2855106527962%29.jpg
    (Çarşılar rotası).
  - `pierre-loti.webp` (`places/`): "Golden Horn panorama from Pierre Loti Hill", Kurmanbek, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Golden_Horn_panorama_from_Pierre_Loti_Hill.jpg
    (Eyüp–Pierre Loti rotası).
  - `buyukada-kedi.webp` (`places/`): "A cat in Büyükada", Maurice Flesier, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:A_cat_in_B%C3%BCy%C3%BCkada.jpg
    (Büyükada rotası).
  - `dolmabahce.webp` (`places/`): "Imperial Gate of Dolmabahçe Palace, Istanbul", Julian Lupyan, CC0, https://commons.wikimedia.org/wiki/File:Imperial_Gate_of_Dolmabah%C3%A7e_Palace%2C_Istanbul.jpg
    (Dolmabahçe–Beşiktaş rotası).
  - Bu fotoğrafların hepsi Wikimedia Commons’tan; küçültülüp WebP’ye çevrildi, değiştirilmiş hâlleri aynı lisansla paylaşılır.
    CC BY 2.0/3.0/4.0: https://creativecommons.org/licenses/by/4.0/ , CC0: https://creativecommons.org/publicdomain/zero/1.0/
  - Fotoğrafı henüz olmayan kartlar, o yerin ilçesinin kartpostal resmini gösterir (`src/lib/postcardArt.ts`, bu projede çizildi).
- İlk karşılama, Koleksiyon, Profil, Görevler ve Seviyeler'in görselleri (`public/photos/sahne/`, `src/data/sceneArt.ts`): bu projede üretilen ebru dokusunun
  üstüne, aşağıdaki Wikimedia Commons fotoğraflarından kesilip yeniden renklendirilmiş parçalarla yapılmış kolajlar. Her birinin
  sabah, gündüz, akşam ve gece hâli var. Kolajlar CC BY-SA 4.0 ile paylaşılır. Uygulamada köşedeki "i" düğmesi künyeyi gösterir.
  - "Paşabahçe", Ail Subway, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Pa%C5%9Fabah%C3%A7e.jpg
    (`karsilama`)
  - "Seagull 2 Istanbul", Mufeedtt213, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Seagull_2_Istanbul.jpg
    (`profil`)
  - "Seagull at Istanbul", İsabellew14, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Seagull_at_Istanbul.jpg
    (`gorevler`)
  - "Turkish tea with classical glass", eXploration Etoile, CC0, https://commons.wikimedia.org/wiki/File:Turkish_tea_with_classical_glass.jpg
    (`karsilama`)
  - "Istanbul - fishing boat", Jorge Franganillo, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_-_fishing_boat.jpg
    (`seviyeler`)
  - "Wooden houses near the Greek Orthodox Ecumenical Patriarchate, Balat, Istanbul", Jwslubbock, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Wooden_houses_near_the_Greek_Orthodox_Ecumenical_Patriarchate,_Balat,_Istanbul.jpg
    (`koleksiyon`)
  - "Nostalgic İstiklal Caddesi Tram (52556940139)", Nan Palmero, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Nostalgic_%C4%B0stiklal_Caddesi_Tram_(52556940139).jpg
    (`profil`)
  - "Istanbul Simit (1)", Benreis, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_Simit_(1).JPG
    (`gorevler`)
  - "KadıköyOldFerryPier", CeeGee, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Kad%C4%B1k%C3%B6yOldFerryPier.jpg
    (`seviyeler`)
  - Lisanslar: https://creativecommons.org/licenses/by-sa/4.0/ , https://creativecommons.org/licenses/by-sa/3.0/ , https://creativecommons.org/licenses/by/4.0/ ,
    https://creativecommons.org/licenses/by/2.0/ , https://creativecommons.org/publicdomain/zero/1.0/
- Giriş ekranının ve Keşfet'in üstündeki fotoğraflar (`public/photos/sehir/`, `src/data/cityPhotos.ts`): Wikimedia Commons'tan;
  kırpıldı, renkleri uygulamanın paletine yaklaştırıldı, WebP'ye çevrildi. CC BY-SA olanların değiştirilmiş hâlleri aynı lisansla
  paylaşılır. Köşedeki "i" düğmesi künyeyi gösterir.
  - `kiz-kulesi-sabah.webp`: "Kız Kulesi Mars 2013", Arild Vågen, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:K%C4%B1z_Kulesi_Mars_2013.jpg
  - `yali.webp`: "Wooden building on the Bosphorus", Wolf, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Wooden_building_on_the_Bosphorus.jpg
  - `galata-sabah.webp`: "Galata Tower (67m) (8394976151)", Jorge Láscar, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Galata_Tower_(67m)_(8394976151).jpg
  - `haydarpasa.webp`: "Haydarpasa tstation", Hasan Ataizi, kamu malı, https://commons.wikimedia.org/wiki/File:Haydarpasa_tstation.png
  - `karakoy.webp`: "Karaköy Mars 2013", Arild Vågen, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Karak%C3%B6y_Mars_2013.jpg
  - `balat-evler.webp`: "Wooden houses near the Greek Orthodox Ecumenical Patriarchate, Balat, Istanbul", Jwslubbock, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Wooden_houses_near_the_Greek_Orthodox_Ecumenical_Patriarchate,_Balat,_Istanbul.jpg
  - `kopru.webp`: "At Istanbul - Wikimedia hackathon boat tour 2025 521", Mike Peel, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:At_Istanbul_-_Wikimedia_hackathon_boat_tour_2025_521.jpg
  - `kiz-kulesi-aksam.webp`: "Kiz Kulesi - panoramio (1)", Mister No, CC BY 3.0, https://commons.wikimedia.org/wiki/File:Kiz_Kulesi_-_panoramio_(1).jpg
  - `vapur-aksam.webp`: "Istanbul ferry at sunset on the Bosphorus - Tarik Kaan Muslu", Tarikkaanmuslu, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_ferry_at_sunset_on_the_Bosphorus_-_Tarik_Kaan_Muslu.jpg
  - `kopru-aksam.webp`: "At Istanbul - Wikimedia hackathon boat tour 2025 521", Mike Peel, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:At_Istanbul_-_Wikimedia_hackathon_boat_tour_2025_521.jpg
  - `kiz-kulesi-gece.webp`: "Kiz Kulesi Maiden Tower In Istanbul (22930227)", Habip Kocak, CC BY 3.0, https://commons.wikimedia.org/wiki/File:Kiz_Kulesi_Maiden_Tower_In_Istanbul_(22930227).jpeg
  - `galata-gece.webp`: "Galata Tower (1)", Jaba1977, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Galata_Tower_(1).jpg
  - `beyoglu-gece.webp`: "Istanbul photos by J.Lubbock 2014 163", Jwslubbock, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Istanbul_photos_by_J.Lubbock_2014_163.jpg
  - `galata.webp`: "Galata Tower (67m.) (8396776708)", Jorge Láscar, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Galata_Tower_(67m.)_(8396776708).jpg
  - Lisanslar: yukarıdakiler ve https://creativecommons.org/licenses/by/3.0/

# Veriler

- Veteriner listesi (`src/data/vets.ts`) ve İstanbul il sınırı (`src/data/istanbulBorder.ts`): © OpenStreetMap katkıcıları,
  ODbL 1.0, https://www.openstreetmap.org/copyright

# Yazılım ve modeller

- Kedi kontrolü modeli (`public/models/cat-check/`): MobileNetV2 1.0/224 (ImageNet), Google, Apache 2.0,
  https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json . Ağırlıklar 8 bite indirildi.
- TensorFlow.js (`@tensorflow/tfjs-core`, `tfjs-converter`, `tfjs-backend-webgl`), Apache 2.0.
- Çıkartma modelleri: DeepLab v3 (`public/models/cat-find/`) ve MagicTouch (`public/models/cat-cut/`), Google MediaPipe, Apache 2.0,
  https://developers.google.com/edge/mediapipe/solutions/vision/interactive_segmenter . `scripts/sticker-model/convert.py` ile
  TensorFlow.js biçimine çevrildi, ağırlıklar 8 bite indirildi.
