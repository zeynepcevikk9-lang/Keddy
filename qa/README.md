# Canlı site testi (otomatik)

`canli-test.cjs`, keddy.pointcraft.com.tr'yi gerçek bir kullanıcı gibi gezer: açılış, TR/EN, yanlış şifre,
kayıt, harita (yakınlaştır, sürükle, konumuma git), arama, kedi kartı, yorum (yaz + sil, `--comment`),
kedi takibi (takip et, listede gör, bırak), galeri, isim tahtı, kedi kontrolü (sahte kamera: kedili fotoğraf geçer, kedisiz durur),
Keşfet (semt, rota, geri düğmesi), koleksiyon ve kartpostallar, Yardım'daki veteriner bağlantısı,
İngilizce, çıkış/giriş, konum izni kapalıyken harita/Yakala/veteriner, masaüstü 1280 ve sonunda test hesabını silme.
Canlı veriye kedi eklemez; kedi, görme, fotoğraf ve isim yazan istekler betikte ayrıca engellenir.

`surekli.cjs` saatlik çağrılır: yeni yükleme (index-*.js değişti) varsa ya da son tam testten ~2 saat geçtiyse
testi çalıştırır, hata çıkarsa bir kez daha dener ve yalnız tekrarlayan sorunları bildirir.
Durum: `/mnt/project-files/keddy/otomatik-test/durum.json`.

    node qa/canli-test.cjs --out /tmp/keddy-qa [--comment]
    node qa/surekli.cjs [--force]

Playwright ve Chromium Claude bulut ortamında hazır gelir (`require('playwright')`).
