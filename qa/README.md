# Canlı site testi (otomatik)

`canli-test.cjs`, keddy.com.tr'yi gerçek bir kullanıcı gibi gezer: açılış, TR/EN, yanlış şifre,
kayıt, harita (yakınlaştır, sürükle, konumuma git), arama, kedi kartı, yorum (yaz + sil, `--comment`),
kedi takibi (takip et, listede gör, bırak), galeri, isim tahtı, kedi kontrolü (sahte kamera: kedili fotoğraf geçer, kedisiz durur),
Keşfet (semt, rota, geri düğmesi), koleksiyon ve kartpostallar, Yardım'daki veteriner bağlantısı,
İngilizce, çıkış/giriş, konum izni kapalıyken harita/Yakala/veteriner, masaüstü 1280 ve sonunda test hesabını silme.
Canlı veriye kedi eklemez; kedi, görme, fotoğraf ve isim yazan istekler betikte ayrıca engellenir.

Yalnız "açılıyor mu" değil, "doğru görünüyor mu" diye de bakar:

- **Harita yazıları:** merkez dışındaki 6 ilçede, iki uzaklıkta, ekranda gerçekten görünen yer adlarını sayar (en az 5).
- **Keşfet görselleri:** fotoğraf yerine çizim gösteren ya da fotoğrafı yüklenmeyen kartları bildirir.
- **Yorum süzgeci:** küfürlü yorum ve açık adres yazmayı dener. İstek tarayıcıdan çıkmadan kesilir, canlıya hiç gitmez.
  Yayındaki yorumları da uygulamanın kendi süzgecinden geçirir.
- **Eski sürüm (`eski-surum.cjs`):** canlı dosyaları önce "eski" işaretiyle, sonra gerçek hâliyle sunar; "Yeni sürüm" şeridi
  çıkmalı ve Yenile yeni sürümü açmalı.
- **Canlılık (`canlilik.cjs`):** vapurlar ve gün ışığı, haftalık özet ve paylaşım görseli, özel gün görevleri, "Şimdi İstanbul'da".
- **Küçük iPhone (`telefon.cjs`):** iPhone SE ve 13'te deklanşör kaydırmadan basılabiliyor mu, kedi kontrolü sürerken "kedi aranıyor" ekranda mı ve 45 sn içinde bitiyor mu, harita iki parmakla küçülüp büyüyor mu ve kaymıyor mu, internet yokken yenileyince uygulama açılıyor mu. (WebKit bu makinede kurulamadığı için iPhone, Chrome'da iPhone ölçüsü ve dokunmatikle taklit edilir.) Ayrıca 4 kat yavaş işlemci ve 4G ile ölçer: haritanın tam çizilmesi (8 sn), en uzak zumda görünen genişlik (40 km), kedi kartı (1,5 sn) ile fotoğraf ve yorumları (3 sn), "Kartı aç" (2 sn), haritadayken Harita sekmesine basınca ilk görünüme dönüş. Sınırlar `qa/telefon.cjs` içindeki `FEEL`'de.
  Görmeler yalnızca tarayıcıda taklit edilir. Canlıdaki sürümde özellik yoksa adım geçti sayılmaz, `skipped` listesine girer.

`gezgin.cjs` bütün sayfalara girer ve gördüğü her düğmeye basar (telefon + masaüstü). JavaScript ve sunucu hatası, boş ekran,
kırık görsel, bozuk metin, yana taşma, tepki vermeyen ya da üstü kapalı düğme arar. Dış bağlantıları açmaz; pasif düğmeleri
listeler. Yazma istekleri kesildiği için canlıda bir şey değişmez. Harita karolarını yüklemez, onlara `canli-test.cjs` bakar.

`surekli.cjs` saatlik çağrılır: yeni yükleme (index-*.js değişti) varsa ya da son tam testten ~2 saat geçtiyse
`canli-test.cjs`'yi çalıştırır, hata çıkarsa bir kez daha dener ve yalnız tekrarlayan sorunları bildirir. Aradaki saatlerde
gezgini 7 dakika çalıştırır; gezgin kaldığı yerden sürer, tur bitince baştan başlar. Çıktıdaki `action`:

| action | anlamı |
|---|---|
| `temiz` | sorun yok |
| `sorun` | yeni bir sorun var (`failed`) |
| `suruyor` | bilinen sorunlar duruyor (`stillOpen`), yenisi yok |
| `duzeldi` | bazı sorunlar düzeldi (`solved`) |

`waitingForUpload`: birleşmiş ama canlıya yüklenmemiş PR'lar. Sorun orada düzeltilmiş olabilir.
Durum: `/mnt/project-files/keddy/otomatik-test/durum.json` ve `gezgin-durum.json`.

    node qa/canli-test.cjs --out /tmp/keddy-qa [--comment]
    node qa/gezgin.cjs --out /tmp/keddy-gezgin [--sure 8] [--durum durum.json]
    node qa/surekli.cjs [--force]

Playwright ve Chromium Claude bulut ortamında hazır gelir (`require('playwright')`).
