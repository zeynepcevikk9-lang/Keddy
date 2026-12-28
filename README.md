# Keddy

<img src="public/icon-512.png" alt="Keddy logosu" width="96" />

İstanbul sokak kedilerini bul, fotoğrafla, kedinin repliğini oku, kartını koleksiyonuna ekle, arkadaşına gönder.
Telefonda tarayıcıdan açılan ve ana ekrana eklenebilen bir web uygulaması (PWA). Türkçe ve İngilizce.

## İlk sürümde olanlar

| Özellik | Durum |
|---|---|
| Harita (Leaflet + OpenFreeMap vektör karoları, sade pastel stil: vapur hatları, raylar ve simgeler yok), kedi işaretleri, semt seçici | ✓ |
| Kedi yakalama: fotoğraf, ad, semt, yaklaşık konum | ✓ |
| Ortak kedi kimliği: yakındaki bilinen kediler önerilir, kullanıcı "bu o" diye eşleştirir | ✓ |
| "İlk keşfeden", "Ön keşif" → ikinci kişi görünce "Doğrulandı" | ✓ |
| Replik havuzu (TR/EN, önceden yazılmış; seviye 5'te yeni replikler) | ✓ |
| Bağ seviyesi (Tanıştık → Efsane), kullanıcı seviyesi ve puan | ✓ |
| Takma ad (bağ seviyesi 2'de açılır, yalnızca kullanıcıda görünür) | ✓ |
| Yorum + hızlı durum etiketleri + fotoğraf (`0011` ile hesabı olan herkes okur/yazar, öncesinde yalnızca kediyi görenler; fotoğraflar gizli depoda, en çok 1 MB) | ✓ (fotoğraf için `0004_comment_photos.sql`) |
| Instagram tarzı yorumlar: avatar, @ad etiketleme, kalp (çift dokunma), tek seviye yanıtlar, en yeni / en beğenilen sıralama, kötüye kullanım sınırı | ✓ (beğeni/yanıt için `0006_comment_likes_replies.sql`; deneme modunda yalnızca cihazda) |
| Yorum süzgeci: küfür/hakaret, açık adres, telefon numarası ve e-posta yayınlanmaz (sosyal medya hesabı serbest), eski kötü yorumlar gizlenir, yorum bildirme (3 kişide gizlenir) | ✓ (sunucuda zorunlu olması ve "Bildir" için `0017_comment_filter.sql`) |
| Benzer kediler: renk/desen etiketi, yakındaki adaylar "Bu kedi mi?" listesinde (aynı renk önce), çift kayıt / "kedi değil" bildirimi ve birleştirme, aynı kediyi 30 dk'da bir sayma | ✓ (sunucu kuralları için `0005_cat_matching.sql`; yerel modda bildirim hemen uygulanır) |
| Misafir mod, kullanıcı adı + şifreyle hesap (e-posta istemez), Google ile giriş | ✓ (sunucu gerekli) |
| Paylaşım kartı görseli, "Çıkartma yap" (512×512 WebP) | ✓ (arka plan silme yok, aşağıya bakın) |
| Yardım ekranı: Alo 153, 112 / HAYDİ, Vetbüs, yakın veterinerler (numaralar resmî kaynaktan, 15.12.2026) | ✓ |
| Gizlilik politikası (`#/privacy`) ve kullanım koşulları / topluluk kuralları (`#/terms`), TR/EN; kayıt ekranından ve Profil'den bağlantı | ✓ |
| Hesabımı sil (Profil'in en altı): hesap, görmeler, fotoğraflar, yorumlar silinir | ✓ (`0009_delete_account.sql` + fotoğrafların silinmesi için `0013_storage_own_photos.sql`) |
| Canlılık: Keşfet'te "şimdi İstanbul'da" satırı ve "Haftanın en güzel anları", haritada günün ışığı ve vapurlar, yakalama kazancı, hafta sonu / özel gün görevleri ve hatıra pulları | ✓ (satırda başkalarının görmeleri için `0018_recent_activity.sql`; kişi, konum ve kesin saat dönmez) |
| Oyun hissi: Keşfet'in üstünde günün saatine göre seçilen, kart gibi geçen İstanbul fotoğrafları, Koleksiyon'da Kedi Atlası (9 tüy rengi), her kediye kendi ebru deseni, semtte görülen kediyle yükselen kartlar (3 Mahalle, 6 Nadir, 10 Efsane), yeni kedi ve kart yükselmesinde açılış animasyonu, günde bir kediyle süren seri (haftada bir mola), haftanın semti; Profil'de "Animasyonları azalt" | ✓ (cihazda hesaplanır) |
| Küçük kedi detayları: saate göre karşılama cümlesi, kaydırınca beliren pati izleri, yedi günde dolan seri patisi, boş ekran kedileri, liste sonunda kuyruk sallayan kedi, deklanşör sesi ve yeni kartta kısa miyav + titreşim (Profil › "Ses ve titreşim"; "Animasyonları azalt" hepsini durdurur) | ✓ (sesler cihazda üretilir, dosya ya da migration yok) |
| Ara sıra uğrayan kedi: alt menünün arkasından çıkıp cama vurur, ip yumağıyla oynar ya da esner; dokununca sevinip gider. Uygulama ~2 dakika açık kalınca, ekrana birkaç saniye dokunulmamışken, günde en çok 3 kez; kamerada, kedi sayfasında, yazarken ve bir pencere açıkken gelmez | ✓ ("Animasyonları azalt" kapatır) |
| Haftanın kedi kaşifi: katılanlar arasında o hafta en çok farklı kedi gören ilk 10 (yalnızca kullanıcı adı ve sayı) | ✓ (`0020_week_board.sql`; çalıştırılmazsa sıralama görünmez) |
| İlçe kartpostalları: 39 ilçenin her biri için bir kartpostal (Koleksiyon › Kartpostallar). O ilçede en az iki ayrı günde 10 farklı kedi görünce açılır, 20 kedide kenarı altın olur, haritada uzaktan bakınca ilçe adının yanında altın pul çıkar (yalnızca sana). "Kedi anı" (uyuyan, merdivende, ...) isteğe bağlı bir nottur; görsel olarak paylaşılır | ✓ (`0010_district_postcards.sql`: ilçe sunucuda hesaplanır; yerel modda aynı çapalarla cihazda) |
| Kedi takibi: kedi kartında ve haritadaki kartta "Takip et"; biri o kediyi yeniden yakalayınca ya da "Şu an burada" deyince Koleksiyon sekmesinde rozet, Koleksiyon › Takip listesinde "Yeni" ve uygulama içi şerit/bildirim (kimin gördüğü ve yer paylaşılmaz; yalnızca kişi sayısı ve saate yuvarlanmış zaman) | ✓ (`0014_cat_follows.sql`; çalıştırılmazsa düğme gizlenir; yerel modda liste tutulur, haber gelmez) |
| Kedi saati: kedinin günün hangi saatlerinde görüldüğü (kartta kadran, haritada "Şimdi ortalıkta") | ✓ (ortak veri için `0003_cat_clock.sql`) |
| Keddy özeti (Wrapped): bu ay / geçen ay / bu yıl, hikâye sayfaları, 1080×1920 paylaşım kartı, ay başında hatırlatma | ✓ (cihazda hesaplanır) |
| Bildirimler: yakındaki kedi, seri hatırlatması, sessiz saatler (Profil → Bildirim ayarları) | ✓ (cihazda üretilir, sunucu gerekmez) |

Sonraya bırakılanlar: takımlar, yapay zekâ replikleri, aksesuar görselleri, isim oylaması, esnaf paneli.

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # birim testleri
npm run build    # dist/ klasörüne üretim derlemesi
```

`.env` dosyası yoksa uygulama **yerel deneme modunda** çalışır: her şey yalnızca o cihazda saklanır, ortak kedi kimliği ve yorumlar kapalıdır. Tasarımı ve akışı denemek için yeterlidir.

## Logo ve ikonlar

Logo (alnında İznik yıldızı olan kedi başı) `src/lib/logo.ts` içinde tek kaynaktan çizilir; başlık, açılış animasyonu ve karşılama ekranı oradan alır.
Logoyu değiştirdikten sonra `public/` altındaki ikonları (PWA 192/512, maskable, apple-touch-icon, favicon) yeniden üretin:

```bash
node scripts/icons.mjs   # PNG için Playwright Chromium gerekir
```

Not: tarayıcıda saklanan ayar anahtarları (`catstanbul.*`) eski kullanıcıların verisi kaybolmasın diye aynı bırakıldı.

## Sunucu (Supabase) kurulumu

1. [supabase.com](https://supabase.com) üzerinde ücretsiz bir proje açın. Ücretsiz katmanın güncel sınırlarını [fiyat sayfasından](https://supabase.com/pricing) kontrol edin.
2. **SQL Editor**'e `supabase/migrations/` klasöründeki dosyaları sırayla (`0001_init.sql`, `0002_usernames.sql`, `0003_cat_clock.sql`, `0004_comment_photos.sql`, `0005_cat_matching.sql`, `0006_comment_likes_replies.sql`, `0007_api_grants.sql`, `0008_email_recovery.sql`, `0009_delete_account.sql`, `0010_district_postcards.sql`, `0011_open_comments.sql`, `0012_popular_cats.sql`, `0013_storage_own_photos.sql`, `0014_cat_follows.sql`, `0015_cat_gallery.sql`, `0016_cat_renames.sql`, `0017_comment_filter.sql`, `0018_recent_activity.sql`, `0019_security_hardening.sql`, `0020_week_board.sql`, `0021_guest_read_only.sql`, `0022_comment_events.sql`; numara sırası önemli) yapıştırıp çalıştırın. `0007` yeni Supabase projelerinde şarttır: tablolar uygulamaya artık otomatik açılmıyor, çalıştırılmazsa site "permission denied" alır ve harita boş kalır.
3. **Authentication** ayarlarında:
   - Anonim girişi açın (misafir göz atma bununla çalışır).
   - E-posta sağlayıcısını açık bırakın; **"Confirm email" KAPALI**, **"Secure email change" KAPALI** olsun (gerekçesi aşağıda).
   - **Custom SMTP** kurun: Supabase'in kendi e-posta gönderimi yalnızca proje ekibinin adreslerine ve saatte birkaç e-posta gönderir; şifre sıfırlama gerçek kullanıcılara ancak kendi SMTP'nizle ulaşır (aşağıya bakın).
   - Google sağlayıcısını açın (Google Cloud'da OAuth istemcisi gerekir).
   - "Manual linking" seçeneğini açın: misafir hesabını Google hesabına bağlarken kartlar korunur.
   - Site URL ve yönlendirme adreslerine yayın adresini ekleyin (ör. `https://zeynepcevikk9-lang.github.io/Keddy/`).
4. `.env.example` dosyasını `.env` olarak kopyalayın, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` değerlerini girin.

### Giriş, kayıt ve hesap kurtarma

Uygulama açılınca, giriş yapmamış kişi önce Twitter/X'teki gibi bir karşılama ekranı görür: **Hesap oluştur**, **Giriş yap** ve küçük bir **Hesap açmadan göz at** bağlantısı. Oturum kalıcıdır; giriş yapmış kişi doğrudan haritaya geçer. Misafir göz atmayı seçerse o açılış boyunca ekran bir daha çıkmaz, uygulama yeniden açıldığında karşılama ekranı tekrar gelir. Misafir yalnızca bakar (harita, kedi kartları, Keşfet, yorumlar); kedi eklemek, yorum, beğeni, takip ya da bildirme isteyince "Devam etmek için hesap aç" penceresi çıkar. Aynı kural sunucuda da geçerlidir (`0021_guest_read_only.sql`).

- **Kayıt:** kullanıcı adı (`@kedisever_34`: 3-20 karakter, küçük harf, rakam, alt çizgi) + e-posta + şifre (en az 8). Misafirken kayıt olan kişinin topladığı kartlar aynı kimlikle hesaba geçer. Kartlarda ve yorumlarda yalnızca `@kullaniciadi` görünür; e-posta kimseye görünmez ve herkese açık `profiles` tablosuna yazılmaz.
- **Giriş:** kullanıcı adı **veya** e-posta + şifre. Kullanıcı adıyla girişte `login_email()` fonksiyonu e-postayı **yalnızca şifre doğruysa** döndürür; aynı kullanıcı adına 15 dakikada 8, aynı IP'den 30 yanlış denemeden sonra bekletir. Böylece kimse kullanıcı adından başkasının e-postasını öğrenemez.
- **Şifremi unuttum:** e-posta yazılır, Supabase sıfırlama bağlantısı gönderir; bağlantı uygulamayı "Yeni şifreni belirle" ekranıyla açar. Süresi dolmuş bağlantıda uygulama yeni bağlantı istemeyi önerir.
- **Eski hesaplar** (PR #11'deki e-postasız kullanıcı adı hesapları, iç adres `ad@users.catstanbul.invalid`) aynen çalışır. Profil'den "E-posta ekle" ile gerçek adres ekleyebilirler; Supabase yeni adrese onay bağlantısı gönderir, onaylanınca sıfırlama o adrese çalışır. Kullanıcı adı değişmez.
- Kullanıcı adı yalnızca bir veritabanı tetikleyicisiyle (kayıt bilgisinden ya da eski iç adresten) ve yalnızca bir kez yazılır; sonradan değiştirilemez.

Supabase ayarları ve nedenleri:
- **Confirm email KAPALI:** kayıt anında tamamlanır, misafirin kartları korunarak hesaba geçer ve kayıt e-posta kotası harcamaz. Bedeli: yazılan e-posta doğrulanmaz; yanlış yazılırsa sıfırlama bağlantısı gitmez. Bu yüzden Profil'de e-posta görünür ve değiştirilebilir. Açarsanız da uygulama çalışır ("onay bağlantısını gönderdik" der), ama her kayıt bir e-posta harcar.
- **Secure email change KAPALI:** açıkken Supabase e-posta değişikliğini eski adrese de onaylatır; eski hesapların iç adresine e-posta gidemediği için "E-posta ekle" hiç tamamlanmaz.
- **Custom SMTP:** ücretsiz seçenekler arasında Brevo (günde 300 e-posta, alan adı gerekmez, tek bir gönderen adresini doğrulamak yeter) veya bir Gmail hesabı + uygulama şifresi var. Authentication → Emails → SMTP Settings.
- **Site URL** `https://zeynepcevikk9-lang.github.io/Keddy/` ve **Redirect URLs** içinde aynı adres olmalı; sıfırlama bağlantısı oraya döner.
- "Reset Password" e-posta şablonunu Authentication → Emails → Templates'ten Türkçeleştirebilirsiniz; bağlantı için `{{ .ConfirmationURL }}` kalmalı.

Şemada neler var:
- Konumlar sunucuda da ~150 m'lik hücre merkezine yuvarlanır; tam nokta hiçbir yerde saklanmaz.
- Kediler yalnızca İstanbul il sınırları içinde (kaba kutu) eklenebilir.
- Görmeleri yalnızca sahibi görür. Yorumları giriş yapmış herkes okur; yazmak, beğenmek ve fotoğraf eklemek için misafir değil, hesaplı olmak gerekir (`0011`; çalıştırılmadıysa eski kural geçerli: yalnızca kediyi görmüş kişiler).
- Fotoğraflar tarayıcıda küçültülüp yeniden kodlanır (EXIF/GPS bilgisi silinir), en çok 2 MB.

Veritabanı kurallarını yerelde denemek için (Postgres gerekir): `supabase/tests/run.sh`. `40_email_login.sql` kullanıcı adı tetikleyicisini, `login_email()` e-posta çözümlemesini ve deneme sınırını, `50_delete_account.sql` hesap silmeyi denetler. Supabase'in auth/storage şemalarının küçük bir taklidini kurar, bütün migration'ları sırayla çalıştırır ve yorum/fotoğraf/kedi saati kurallarını üç örnek kullanıcıyla sınar. Beğeni ve yanıt kuralları (`30_comment_likes_replies.sql`) kendi kendini denetler: bir beklenti tutmazsa betik hata koduyla biter.

### Benzer kediler nasıl ayırt edilir?
Fotoğraftan kedi tanımak güvenilir değil (binlerce tekir birbirine benzer). Keddy üç ipucu kullanır ve son kararı insan verir: (1) yalnızca ~350 m içindeki kediler aday olur, (2) renk/desen etiketi aynı renkteki kedileri öne çıkarır, (3) kullanıcı adayların fotoğraflarına bakıp "Bu o" der ya da yeni kedi ekler. Yanlışlıkla açılan çift kayıtları, iki kediyi de görmüş 3 hesaplı kullanıcı bildirince yeni kayıt eskisine katılır (görmeler, yorumlar, takma adlar taşınır; eski bağlantılar yeni karta yönlenir). Kaydı açan kişi kendi kaydını bildirirse hemen düzelir. Puan şişirmeye karşı sunucu: görme saatini kendisi yazar, aynı kediyi 30 dk'da bir sayar, kediden ~1 km uzaktaki görmeyi reddeder, günde en çok 100 görme / 30 yeni kedi / 10 bildirim kabul eder.

### Fotoğrafta gerçekten kedi var mı?
Kamera ekranı açılınca telefona küçük bir görüntü sınıflandırıcı iner (MobileNetV2, 8 bit, ~3,5 MB, `public/models/cat-check/`; TensorFlow.js ile çalışır, `src/lib/catDetect.ts`). Fotoğraf çekilince telefonda, üç ölçekte üst üste binen karelere bakılır; kedi küçük kalsa da bulunur. Kedi bulunamazsa "Bu fotoğrafta kedi göremedim" uyarısı çıkar: kullanıcı yeniden çeker ya da "Bu bir kedi, devam et" der. Fotoğraf bu kontrol için hiçbir yere gönderilmez. Kontrol tarayıcıda çalıştığı için kararlı biri atlatabilir; asıl koruma sunucu kuralları ve üç kişinin "Kedi değil" bildirimidir. Model yüklenemezse (WebGL yok, çevrimdışı ilk kullanım) kontrol atlanır. Model, `tfjs-models` deposundaki MobileNetV2 1.0/224'ün ağırlıkları 8 bite indirilmiş hâlidir.

## Yayın (GitHub Pages)

`.github/workflows/ci.yml` her PR'da test ve derleme yapar, `main`'e her birleştirmede siteyi yayınlar.

1. Repo **Settings → Pages → Source: GitHub Actions** seçin.
2. Sunucuyu bağlamak için **Settings → Secrets and variables → Actions → Variables** bölümüne `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ekleyin. (Anon anahtar tarayıcıya zaten gider; gizli değildir. Asıl koruma veritabanı kurallarıdır.)

Adres: `https://zeynepcevikk9-lang.github.io/Keddy/`

## Google'da bulunma

Uygulamanın ekranları `#` ile değişir; Google `#` sonrasını ayrı sayfa saymaz. Bu yüzden derleme, uygulamanın yanında düz HTML rehber sayfaları da üretir (`src/seo/`, içerik `src/data/guide.ts` ve `story.ts`'ten gelir):

- `/istanbul-sokak-kedileri/`, `/semtler/<ad>/`, `/rotalar/<ad>/` ve İngilizceleri `/en/...`; ayrıca `sitemap.xml` ve `robots.txt`.
- **Yeni rota** eklenince `src/seo/slugs.ts`'e adresi de eklenir (test hatırlatır). Yayına çıkmış adres değiştirilmez.
- **Gizlilik:** bu sayfalarda tek tek kedi, kedi sayısı, koordinat ya da harita bağlantısı olmaz (`tests/seo.test.ts` denetler).
- Hangi adreste yayınlanırsa yayınlansın canonical `https://keddy.com.tr/` olur (`src/seo/site.ts`).
- **Search Console:** en kolayı DNS (TXT) kaydıdır. HTML etiketi kullanılacaksa kod `GOOGLE_VERIFICATION`'a yazılır; HTML dosyası kullanılacaksa `google....html` değiştirilmeden `public/` klasörüne konur.

## Yayın kontrol listesi

Kodda hazır olanlar:

- [x] Gizlilik politikası ve kullanım koşulları / topluluk kuralları (TR/EN), metinler `src/data/legal.ts`. Uygulamanın davranışı değişirse (yeni hizmet, analiz aracı, konum kullanımı) bu dosya ve `LEGAL_UPDATED` güncellenmeli.
- [x] Hesap silme (Profil › Hesabımı sil). Önce kullanıcının fotoğraflarını Storage API ile siler, sonra `delete_my_account()` hesabı ve bağlı bütün satırları siler. Sunucuda `0009` yoksa hiçbir şey silmeden "henüz açılmadı" der.
- [x] Yardım numaraları resmî kaynaklardan doğrulandı (`src/data/help.ts`, kaynak bağlantıları ekranda görünür). `tests/help.test.ts` kaynaksız numarayı reddeder.
- [x] 404: uygulama içinde (`#/olmayan-sayfa`) ve GitHub Pages için `404.html` (derlemede üretilir).
- [x] Çevrimdışı: uygulama kabuğu ve yazı tipleri önbellekte; bağlantı yokken üstte uyarı şeridi. Yakalanan kedi telefonda bekler (`src/lib/outbox.ts`), bağlantı gelince uygulama açıkken yüklenir; görme zamanını sunucu yazar.
- [x] "Telefonuna ekle" ipucu yalnızca kalıcı adreste (keddy.com.tr) görünür: kurulu uygulama ve bekleyen kediler adrese bağlıdır, eski adresten kurulan taşınmaz (`src/lib/install.ts`). Eski adresi yönlendirmeden önce bunu hesaba katın.
- [x] Paylaşım önizlemesi: açıklama, Open Graph ve Twitter etiketleri, `public/og.png` (yeniden üretmek için `node scripts/og.mjs`). Site adresi farklıysa derlemede `VITE_SITE_URL` verin.
- [x] PWA manifest: ad, açıklama, ikonlar (maskable dahil), `id`, dikey yön, "Kedi yakala" ve "Keşfet" kısayolları.
- [x] Yazı tipleri uygulamayla geliyor (Google Fonts'a istek yok).

Supabase panelinde yapılacaklar (kod dışı):

- [x] `0009`–`0012` (hesap silme, ilçe kartpostalları, herkese açık yorumlar, popüler kediler) canlı veritabanında çalıştırıldı (21 Aralık 2026).
- [ ] `0013_storage_own_photos.sql` dosyasını SQL Editor'de çalıştırın (olmazsa hesap silinince kedi fotoğrafları depoda ve herkese açık adresinde kalır).
- [ ] `0014_cat_follows.sql` dosyasını SQL Editor'de çalıştırın (kedi takibi; çalıştırılmazsa takip düğmesi görünmez).
- [ ] `0019_security_hardening.sql` dosyasını SQL Editor'de çalıştırın (sahte takma ad, resmî görünen/küfürlü kullanıcı adı, geçmiş tarihli yorum, taze hesapla toplu bildirim ve sınırsız yükleme kapanır).
- [ ] Authentication: Confirm email KAPALI, Secure email change KAPALI, Custom SMTP, Site URL ve Redirect URLs (yukarıda).
- [ ] İletişim e-postası: `src/data/legal.ts` içindeki `CONTACT.email` boş; doldurulursa gizlilik sayfasında görünür. Boşken yalnızca GitHub "Issues" bağlantısı gösterilir.

Sonra bakılacaklar:

- **İstanbul fotoğrafları:** yeni fotoğraf eklemek için `public/photos/` + `src/data/heroPhotos.ts` / `src/data/placePhotos.ts` + `CREDITS.md` (lisansıyla birlikte).
- **İlçe belediyesi numaraları:** sık değiştiği için listelenmiyor; eklenirse her birine kaynak ve tarih gerekir.
- **WhatsApp çıkartma biçimi:** 512×512 WebP, 100 KB altı olarak üretiliyor; güncel kuralı resmî belgeden doğrulayın.
- **Arka plan silme:** şimdilik fotoğraf yuvarlak kesiliyor; kütüphane/model lisansı seçmeden önce kontrol edilmeli.
- **Harita karoları:** OpenFreeMap (ücretsiz, anahtarsız). Stil: `src/lib/mapStyle.ts`.
- **Apple ile giriş:** mağaza uygulaması yapılırsa gerekebilir; PWA için şimdilik yok.

## Klasörler

```
src/
  data/       depo katmanı (yerel deneme + Supabase), yardım listesi
  lib/        konum yuvarlama, seviye/puan, replikler, görsel ve çıkartma üretimi
  screens/    Harita, Yakala, Kart, Koleksiyon, Yardım, Profil
  i18n.ts     Türkçe/İngilizce metinler
supabase/migrations/  veritabanı şeması ve erişim kuralları
tests/        birim testleri
```
