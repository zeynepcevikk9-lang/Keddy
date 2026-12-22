# Kedi kontrolü ölçümü

`src/lib/catDetect.ts` kararını gerçek fotoğraflarla ölçer. `sources.json` Wikimedia Commons'tan 271
özgür lisanslı fotoğrafı listeler (kaynak, lisans, yazar her satırda): 104 kedi (İstanbul sokak kedileri,
siyah, beyaz, kırmızı, yavru, uyuyan, gece) ve 167 kedi olmayan (ayak, el, yemek, köpek, tilki, sincap,
insan, selfie, sokak, kapı, deniz, ayakkabı, çanta, çorap, yastık, oyuncak ayı, dizüstü bilgisayar).
Fotoğraflar repoya konmaz; betik ilk çalışmada indirir.

```sh
npm i --no-save @tensorflow/tfjs-node@4.22.0 sharp
node --experimental-strip-types scripts/cat-check-bench/bench.mjs /tmp/keddy-bench
```

## 21 Aralık 2026 sonucu

| | Kedi değil, kabul edildi | Gerçek kedi, doğrudan geçti |
|---|---|---|
| Eski kural (tek karede ≥ 0,25) | 11/167 (%6,6) | 86/104 (%82,7) |
| Yeni kural (doğrulamalı, ≥ 0,20) | 7/167 (%4,2) | 87/104 (%83,7) |

Yeni kuralın üç kademesi: kediler 87 kedi / 6 emin değil / 11 kedi yok; kedi olmayanlar 7 / 14 / 146.
İnsan, ayak, el, yemek, eşya, sokak ve manzara fotoğraflarından (124) yalnızca biri (balık ağları
arasında bir ayak) kabul edildi. Kalan yanlış kabuller kediye benzeyen hayvanlar: 3 tilki, 2 sincap,
1 köpek. Kedi bulunamayan gerçek kediler çoğunlukla çok uzakta, gecede ya da kısmen görünüyor.
