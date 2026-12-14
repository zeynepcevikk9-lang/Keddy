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
| Yorum + hızlı durum etiketleri + fotoğraf (yalnızca kediyi görenler okur/yazar; fotoğraflar gizli depoda, en çok 1 MB) | ✓ (fotoğraf için `0004_comment_photos.sql`) |
| Instagram tarzı yorumlar: avatar, @ad etiketleme, kalp (çift dokunma), tek seviye yanıtlar, en yeni / en beğenilen sıralama, kötüye kullanım sınırı | ✓ (beğeni/yanıt için `0006_comment_likes_replies.sql`; deneme modunda yalnızca cihazda) |
| Benzer kediler: renk/desen etiketi, yakındaki adaylar "Bu kedi mi?" listesinde (aynı renk önce), çift kayıt / "kedi değil" bildirimi ve birleştirme, aynı kediyi 30 dk'da bir sayma | ✓ (sunucu kuralları için `0005_cat_matching.sql`; yerel modda bildirim hemen uygulanır) |
| Misafir mod, kullanıcı adı + şifreyle hesap (e-posta istemez), Google ile giriş | ✓ (sunucu gerekli) |
| Paylaşım kartı görseli, "Çıkartma yap" (512×512 WebP) | ✓ (arka plan silme yok, aşağıya bakın) |
| Yardım ekranı (sabit liste) | ✓ (numaralar doğrulanmadı) |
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
2. **SQL Editor**'e `supabase/migrations/` klasöründeki dosyaları sırayla (`0001_init.sql`, `0002_usernames.sql`, `0003_cat_clock.sql`, `0004_comment_photos.sql`, `0005_cat_matching.sql`, `0006_comment_likes_replies.sql`, `0007_api_grants.sql`; numara sırası önemli) yapıştırıp çalıştırın. `0007` yeni Supabase projelerinde şarttır: tablolar uygulamaya artık otomatik açılmıyor, çalıştırılmazsa site "permission denied" alır ve harita boş kalır.
3. **Authentication** ayarlarında:
   - Anonim girişi açın (misafir mod bununla çalışır).
   - E-posta sağlayıcısını açık bırakın ve **"Confirm email" seçeneğini kapatın** (kullanıcı adıyla giriş bunu gerektirir, aşağıya bakın).
   - Google sağlayıcısını açın (Google Cloud'da OAuth istemcisi gerekir).
   - "Manual linking" seçeneğini açın: misafir hesabını Google hesabına bağlarken kartlar korunur.
   - Site URL ve yönlendirme adreslerine yayın adresini ekleyin (ör. `https://zeynepcevikk9-lang.github.io/Keddy/`).
4. `.env.example` dosyasını `.env` olarak kopyalayın, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` değerlerini girin.

### Kullanıcı adıyla giriş

Herkes misafir başlar. Profil ekranından Twitter gibi benzersiz bir kullanıcı adı (`@kedisever_34`: 3-20 karakter, küçük harf, rakam, alt çizgi) ve şifre seçince misafir hesap aynı kimlikle kalıcı hesaba döner; toplanan kartlar ve keşifler korunur. Kartlarda ve yorumlarda `@kullaniciadi` görünür.

- E-posta istenmez. Supabase Auth e-postayla çalıştığı için uygulama kullanıcı adından teslim edilemeyen bir iç adres türetir (`kedisever_34@users.catstanbul.invalid`). Bu adrese hiçbir zaman e-posta gitmez.
- Bu yüzden **"Confirm email" kapalı olmalı**. Açık kalırsa Supabase bu adrese onay e-postası göndermeye çalışır ve uygulama "Sunucu ayarı eksik" hatası gösterir.
- Şifre sıfırlama yoktur: şifresini unutan hesabını kaybeder. Uygulama bunu kayıt sırasında açıkça söyler ve hesaplı kullanıcılara Google hesabını yedek giriş olarak bağlamayı önerir.
- Kullanıcı adı yalnızca giriş adresinden bir veritabanı tetikleyicisiyle yazılır; istemci elle değiştiremez, kullanıcı adı sonradan değiştirilemez.
- "Password Changed" / "Email Changed" bildirim e-postalarını açmayın (bu adreslere gidemezler).

Şemada neler var:
- Konumlar sunucuda da ~150 m'lik hücre merkezine yuvarlanır; tam nokta hiçbir yerde saklanmaz.
- Kediler yalnızca İstanbul il sınırları içinde (kaba kutu) eklenebilir.
- Görmeleri yalnızca sahibi görür. Yorumları yalnızca o kediyi görmüş kişiler okur; yazmak için misafir değil, hesaplı olmak gerekir.
- Fotoğraflar tarayıcıda küçültülüp yeniden kodlanır (EXIF/GPS bilgisi silinir), en çok 2 MB.

Veritabanı kurallarını yerelde denemek için (Postgres gerekir): `supabase/tests/run.sh`. Supabase'in auth/storage şemalarının küçük bir taklidini kurar, bütün migration'ları sırayla çalıştırır ve yorum/fotoğraf/kedi saati kurallarını üç örnek kullanıcıyla sınar. Beğeni ve yanıt kuralları (`30_comment_likes_replies.sql`) kendi kendini denetler: bir beklenti tutmazsa betik hata koduyla biter.

### Benzer kediler nasıl ayırt edilir?
Fotoğraftan kedi tanımak güvenilir değil (binlerce tekir birbirine benzer). Keddy üç ipucu kullanır ve son kararı insan verir: (1) yalnızca ~350 m içindeki kediler aday olur, (2) renk/desen etiketi aynı renkteki kedileri öne çıkarır, (3) kullanıcı adayların fotoğraflarına bakıp "Bu o" der ya da yeni kedi ekler. Yanlışlıkla açılan çift kayıtları, iki kediyi de görmüş 3 hesaplı kullanıcı bildirince yeni kayıt eskisine katılır (görmeler, yorumlar, takma adlar taşınır; eski bağlantılar yeni karta yönlenir). Kaydı açan kişi kendi kaydını bildirirse hemen düzelir. Puan şişirmeye karşı sunucu: görme saatini kendisi yazar, aynı kediyi 30 dk'da bir sayar, kediden ~1 km uzaktaki görmeyi reddeder, günde en çok 100 görme / 30 yeni kedi / 10 bildirim kabul eder.

## Yayın (GitHub Pages)

`.github/workflows/ci.yml` her PR'da test ve derleme yapar, `main`'e her birleştirmede siteyi yayınlar.

1. Repo **Settings → Pages → Source: GitHub Actions** seçin.
2. Sunucuyu bağlamak için **Settings → Secrets and variables → Actions → Variables** bölümüne `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ekleyin. (Anon anahtar tarayıcıya zaten gider; gizli değildir. Asıl koruma veritabanı kurallarıdır.)

Adres: `https://zeynepcevikk9-lang.github.io/Keddy/`

## Yayından önce yapılacaklar

- **Yardım ekranı:** `src/data/help.ts` içindeki hiçbir numara/saat doğrulanmadı. Her giriş resmî kaynaktan kontrol edilip `verified: true`, `source`, `checkedAt` eklenmeden "Ara" düğmesi görünmez.
- **WhatsApp çıkartma biçimi:** 512×512 WebP, 100 KB altı olarak üretiliyor; güncel kuralı resmî belgeden doğrulayın.
- **Arka plan silme:** şimdilik fotoğraf yuvarlak kesiliyor. Tarayıcıda çalışan arka plan silme kütüphanelerinin ve modellerinin lisansı ticari kullanıma uygun mu, seçmeden önce kontrol edilmeli.
- **KVKK:** fotoğraf saklama süresi ve aydınlatma metni.
- **Harita karoları:** OpenFreeMap (ücretsiz, anahtarsız, ticari kullanım serbest). Stil: `src/lib/mapStyle.ts`.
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
