# Çıkartma kesimi ölçümü

`src/lib/catCut.ts` içindeki kesimi, COCO val2017'deki kedili 184 fotoğrafta elle çizilmiş kedi sınırlarıyla
karşılaştırır. Fotoğraflar (Flickr, çeşitli lisanslar) yalnızca ölçüm içindir, repoya konmaz.

Klasörde `cats.json` (`[{ file, cats: [{ area, segmentation }], person }]`, `instances_val2017.json`'dan süzülür)
ve `cat/` altında fotoğraflar beklenir: https://s3.amazonaws.com/images.cocodataset.org/annotations/annotations_trainval2017.zip

```sh
npm i --prefix /tmp/bench-node @tensorflow/tfjs-node@4.22.0 sharp
BENCH_MODULES=/tmp/bench-node node --experimental-strip-types scripts/sticker-bench/bench.mjs /tmp/coco sonuc.json 0/1
```

Son parametre `parça/toplam`: işi birkaç sürece bölmek için. `DUMP=klasör` maskeleri de yazar.

## 28 Aralık 2026 sonucu

IoU: kesim ile gerçek kedinin kesişim/birleşim oranı. 0,7 üstü gözle temiz, 0,5 altı yanlış kesim.

| | Fotoğraf | Ortalama IoU | ≥ 0,7 | < 0,5 |
|---|---|---|---|---|
| Uygulama kendinden emin, doğrudan gösterdi (uyum ≥ 0,6) | 137 (%74) | 0,83 | 112 | 6 |
| Emin değil, kullanıcıdan kediye dokunması istenir | 47 (%26) | | | |
| Bütün fotoğraflarda kedinin ortasına dokunulsa | 184 | 0,80 | 144 | 17 |

- Karanlık fotoğraflar (ortalama parlaklık < 70, 17 adet): 10'unda emin, 7'si temiz, 1'i yanlış; dokununca 13'ü temiz.
- İnsanlı ya da birden çok kedili (37 adet): 20'sinde emin, 14'ü temiz, 1'i yanlış; dokununca 28'i temiz.
- Kedi karenin %4'ünden küçükse (37 adet): 15'inde emin, 10'u temiz, 3'ü yanlış; dokununca 27'si temiz.
- Yanlışların çoğu: yanındaki köpeğin seçilmesi, koyu kedinin koyu zemine karışması.

Uyum eşiği fotoğrafların yarısında seçildi, öteki yarıda sınandı; tablo ikisinin toplamıdır.
İndirme: `cat-find` 0,8 MB + `cat-cut` 3,3 MB, ilk çıkartmada bir kez.
