// Gizlilik politikası ve kullanım koşulları / topluluk kuralları (TR + EN).
// Metin uygulamanın GERÇEKTE yaptığını anlatır; davranış değişirse (yeni bir hizmet, analiz aracı,
// konum kullanımı) bu dosya da güncellenmeli ve LEGAL_UPDATED değişmeli.

type L10n = { tr: string; en: string };
export type LegalSection = { title: L10n; body: L10n[] };
export type LegalDoc = { title: L10n; intro: L10n; sections: LegalSection[] };

export const LEGAL_UPDATED = '2026-12-29';

/** İletişim. E-posta boşsa yalnızca GitHub bağlantısı gösterilir (yayından önce bir adres eklenmesi önerilir). */
export const CONTACT = {
  email: '',
  issues: 'https://github.com/zeynepcevikk9-lang/Keddy/issues',
};

export const PRIVACY: LegalDoc = {
  title: { tr: 'Gizlilik politikası', en: 'Privacy policy' },
  intro: {
    tr: 'Keddy, İstanbul’un sokak kedilerini fotoğraflayıp koleksiyon yaptığın, gönüllü olarak geliştirilen ve kâr amacı gütmeyen bir uygulamadır. Reklam yok, analiz/izleme aracı yok, verin satılmaz. Bu sayfa hangi bilgiyi neden tuttuğumuzu ve nasıl silebileceğini anlatır.',
    en: 'Keddy is a free, volunteer-built, non-profit app for photographing and collecting Istanbul’s street cats. There are no ads, no analytics or tracking tools, and your data is never sold. This page explains what we keep, why, and how you can delete it.',
  },
  sections: [
    {
      title: { tr: 'Tuttuğumuz bilgiler', en: 'What we keep' },
      body: [
        {
          tr: 'Hesap: kullanıcı adın, e-posta adresin (şifre sıfırlama için) ve şifren (yalnızca şifrelenmiş özeti). Google ile bağlanırsan Google’ın paylaştığı e-posta adresi. Misafir olarak girersen yalnızca rastgele bir kimlik oluşur.',
          en: 'Account: your username, your email address (for password resets) and your password (stored only as a hash). If you link Google, the email address Google shares. As a guest, only a random ID is created.',
        },
        {
          tr: 'Kedi kayıtları: çektiğin kedi fotoğrafları, kediye verdiğin ad, semt, tarih ve yaklaşık konum. Yorumların, yorum fotoğrafların, beğenilerin, takip ettiğin kediler (ve haberlerine en son ne zaman baktığın) ve hatalı/çift kayıt bildirimlerin.',
          en: 'Cat records: the cat photos you take, the names you give, the neighbourhood, the date and an approximate location. Your comments, comment photos, likes, the cats you follow (and when you last checked their news) and wrong/duplicate reports.',
        },
        {
          tr: 'İsim geçmişi: bir kediye isim verdiğinde ya da ismini değiştirdiğinde isim, senin hesabın ve tarih kaydedilir. Kimin ne zaman isim değiştirebileceği bu kayıtlardan ve kendi görmelerinden hesaplanır; verdiğin bir isim değişirse uygulamayı açtığında haber verilir.',
          en: 'Name history: when you name a cat or rename it, the name, your account and the date are recorded. Who may rename when is worked out from these records and their own sightings; if a name you gave is changed, you are told when you open the app.',
        },
        {
          tr: 'Güvenlik: yanlış şifre denemelerini sınırlamak için kullanıcı adı ve IP adresi en fazla bir gün tutulur.',
          en: 'Security: to limit wrong password attempts, the username and IP address are kept for at most one day.',
        },
      ],
    },
    {
      title: { tr: 'Konum', en: 'Location' },
      body: [
        {
          tr: 'Konumun yalnızca sen izin verirsen ve uygulama açıkken kullanılır: haritada yerini göstermek, yakındaki kedileri ve rotaları sıralamak ve fotoğrafın çekildiği yeri kaydetmek için.',
          en: 'Your location is used only if you allow it and while the app is open: to show where you are on the map, sort nearby cats and routes, and record where a photo was taken.',
        },
        {
          tr: 'Sunucuya hiçbir zaman tam konumun gitmez. Bir kedi kaydedilirken konum önce telefonunda, sonra sunucuda yaklaşık 150 metrelik bir kareye yuvarlanır; haritada kediler bu yaklaşık alanda görünür. Yol tarifi de kedinin noktasını ya da adresini değil, yakındaki bilinen bir yeri açar.',
          en: 'Your exact location is never sent to our server. When a cat is saved, the position is rounded to a roughly 150-metre square, first on your phone and again on the server; cats appear on the map within that approximate area. Directions open a well-known place nearby, never the cat’s spot or an address.',
        },
        {
          tr: 'Haritanın son konumdan açılması için son konumun yalnızca bu cihazda saklanır. Bildirim hatırlatmaları da konumu yalnızca cihazında kullanır.',
          en: 'Your last position is kept on this device only, so the map can open there. Notification reminders also use your location on the device only.',
        },
        {
          tr: 'Yardım ekranındaki veteriner listesi konumunu yalnızca cihazında kullanır. Bir kliniği haritada açarsan Google ya da Apple Haritalar’a konumun değil, kliniğin ve ilçenin adı gider. Konum iznini istediğin an telefonunun ayarlarından kapatabilirsin.',
          en: 'The vet list on the Help screen uses your location only on your device. If you open a clinic on a map, the clinic and district names go to Google or Apple Maps, not your location. You can turn location access off at any time in your phone’s settings.',
        },
        {
          tr: 'Fotoğrafta kedi olup olmadığı telefonunda, uygulamanın içindeki küçük bir modelle kontrol edilir. Bu kontrol için fotoğraf hiçbir yere gönderilmez. Kedi çıkartması da telefonunda kesilir; çıkartmada konum bilgisi olmaz.',
          en: 'Whether a photo shows a cat is checked on your phone, by a small model inside the app. The photo is not sent anywhere for this check. Cat stickers are cut out on your phone too; a sticker carries no location.',
        },
      ],
    },
    {
      title: { tr: 'Kimler neyi görür', en: 'Who sees what' },
      body: [
        {
          tr: 'Herkes: kedinin adı, kapak fotoğrafı, yaklaşık konumu, kaç kişinin gördüğü, onu ilk bulanın kullanıcı adı ve isim geçmişi (önceki isimler, her ismi verenin kullanıcı adı ve tarihi).',
          en: 'Everyone: a cat’s name, cover photo, approximate location, how many people have seen it, the username of whoever found it first and its name history (earlier names, the username of whoever gave each one and when).',
        },
        {
          tr: 'Giriş yapmış herkes: bir kedinin galerisindeki fotoğraflar, yani o kediyi görenlerin yakalarken çektiği fotoğraflar. Galeride kimin çektiği, saat ve konum görünmez; yalnızca çekildiği gün görünür. Kendi fotoğrafını kedi sayfasındaki galeriden istediğin an gizleyebilir, yeniden gösterebilirsin. Galeri açılmadan önce çektiğin fotoğraflar gizli başlar. Kedi kontrolünden geçmeyen ama yine de kaydettiğin fotoğraflar da gizli başlar.',
          en: 'Everyone who is signed in: the photos in a cat’s gallery, meaning the photos people took when they caught that cat. The gallery doesn’t show who took a photo, the time or the location; only the day it was taken. You can hide your own photo from the gallery on the cat’s page at any time, and show it again. Photos you took before the gallery opened start hidden. Photos that didn’t pass the cat check but you saved anyway also start hidden.',
        },
        {
          tr: 'Hesabı olan herkes galerideki bir fotoğrafı bildirebilir (kedi yok, yüz, plaka, ev içi). Üç farklı kişi bildirince fotoğraf galeriden kalkar. Kimin bildirdiği kimseye gösterilmez.',
          en: 'Anyone with an account can report a gallery photo (no cat, faces, plates, inside a home). When three different people report it, the photo is removed from the gallery. Who reported is never shown.',
        },
        {
          tr: 'Haftanın kedi kaşifi listesi: yalnızca “Katıl” dersen kullanıcı adın, sıran ve o hafta gördüğün farklı kedi sayısı herkese görünür. Yer, saat ve fotoğraf görünmez; Görevler ekranından istediğin an çıkabilirsin.',
          en: 'Cat explorer of the week: only if you press “Join”, your username, place and the number of different cats you saw that week are visible to everyone. No location, time or photo is shown; you can leave at any time from the Quests screen.',
        },
        {
          tr: 'Giriş yapmış herkes: kedilerin altındaki yorumlar, yorum fotoğrafları ve beğeniler (kullanıcı adınla).',
          en: 'Everyone who is signed in: the comments, comment photos and likes under cats (with your username).',
        },
        {
          tr: 'Takip ettiğin bir kediyi başkası görünce sana yalnızca kaç kişinin gördüğü ve saat (saate yuvarlanmış) gösterilir; kimin gördüğü, fotoğrafı ve kesin yeri gösterilmez. Senin görmelerin de başkalarına aynı şekilde, yalnızca sayı ve saat olarak yansır.',
          en: 'When someone else sees a cat you follow, you only see how many people saw it and the hour (rounded); not who saw it, their photo or the exact spot. Your own sightings show up for others the same way, only as a count and an hour.',
        },
        {
          tr: 'Yalnızca sen: kendi görmelerin (ne zaman, nerede), koleksiyonun, galeride gizlediğin fotoğrafların, takip ettiğin kediler, e-posta adresin.',
          en: 'Only you: your own sightings (when and where), your collection, the photos you hid from galleries, the cats you follow and your email address.',
        },
      ],
    },
    {
      title: { tr: 'Kullandığımız hizmetler', en: 'Services we use' },
      body: [
        {
          tr: 'Supabase: hesaplar, veritabanı ve fotoğraf depolama. GitHub Pages: uygulamanın kendisini sunar. OpenFreeMap ve OpenStreetMap: harita görüntüleri. Şifre sıfırlama e-postaları bir e-posta gönderim hizmetiyle iletilir.',
          en: 'Supabase: accounts, database and photo storage. GitHub Pages: serves the app itself. OpenFreeMap and OpenStreetMap: map images. Password reset emails go through an email delivery service.',
        },
        {
          tr: 'Bu hizmetler, isteği karşılamak için cihazının IP adresini ve harita için baktığın bölgeyi görebilir; sunucuları Türkiye dışında olabilir. Yazı tipleri uygulamayla birlikte gelir, başka bir siteden yüklenmez.',
          en: 'To answer requests these services can see your device’s IP address and, for maps, the area you are looking at; their servers may be outside Türkiye. Fonts ship with the app and are not loaded from another site.',
        },
      ],
    },
    {
      title: { tr: 'Bu cihazda tutulanlar', en: 'Stored on this device' },
      body: [
        {
          tr: 'Dil, tema, aksesuarlar, bildirim tercihleri, son konum ve çevrimdışı kullanım için uygulama dosyaları ile koleksiyonunun son kopyası (adın, e-postan ve görmelerin) tarayıcının deposunda tutulur; çıkış yapınca bu kopya silinir. Çevrimdışı yakaladığın kedilerin fotoğrafı, adı ve yaklaşık yeri yüklenene ya da sen silene kadar bu cihazda bekler. Reklam ya da takip çerezi kullanmayız.',
          en: 'Language, theme, accessories, notification settings, last position and, for offline use, app files and the latest copy of your collection (your name, email and sightings) are kept in your browser’s storage; that copy is removed when you sign out. Cats you catch offline (photo, name and approximate area) wait on this device until they upload or you delete them. We use no advertising or tracking cookies.',
        },
      ],
    },
    {
      title: { tr: 'Saklama ve silme', en: 'Keeping and deleting' },
      body: [
        {
          tr: 'Bilgilerin hesabın durduğu sürece tutulur. Profil › “Hesabımı sil” ile hesabını istediğin an silebilirsin: hesabın, görmelerin, fotoğrafların, yorumların, beğenilerin ve takiplerin kalıcı olarak silinir, bu cihazdaki Keddy verisi de temizlenir.',
          en: 'Your data is kept for as long as your account exists. You can delete your account at any time from Profile › “Delete my account”: your account, sightings, photos, comments, likes and follows are deleted permanently, and Keddy data on this device is cleared.',
        },
        {
          tr: 'İlk senin eklediğin bir kediyi kartının en altından silebilirsin. Kediyi başka kimse görmediyse, yorumlamadıysa ve takip etmiyorsa tamamen silinir. Başkaları da onu tanıyorsa kedi haritada kalır; senin görmelerin, fotoğrafların ve kullanıcı adın kaldırılır, yorumların sen silene kadar durur.',
          en: 'You can delete a cat you added first at the bottom of its card. If nobody else has seen, commented on or followed it, it is deleted completely. If others know it too, the cat stays on the map; your sightings, photos and username are removed, and your comments stay until you delete them.',
        },
        {
          tr: 'İlk bulduğun kediler başkaları da onları topladığı için haritada kalır; adın kaldırılır ve kapak fotoğrafı başka birinin galeride görünen fotoğrafına geçer, yoksa boş kalır. Kedilere verdiğin isimler kedinin adı ve isim geçmişinde kalır, yanlarındaki kullanıcı adın kaldırılır. Yedeklerden silinmesi birkaç hafta sürebilir.',
          en: 'Cats you found first stay on the map because others collect them too; your name is removed and the cover photo switches to someone else’s photo that is visible in the gallery, or stays empty. Names you gave cats stay as the cat’s name and in its name history, without your username. Removal from backups can take a few weeks.',
        },
      ],
    },
    {
      title: { tr: 'Hakların', en: 'Your rights' },
      body: [
        {
          tr: '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) ve bulunduğun yere göre GDPR kapsamında bilgilerine erişme, düzeltme, silme ve işlenmesine itiraz etme hakkın var. Çoğunu uygulamanın içinden yapabilirsin; diğer istekler için bize yaz.',
          en: 'Under Türkiye’s data protection law (KVKK, Law No. 6698) and, depending on where you live, the GDPR, you can access, correct and delete your data and object to its use. You can do most of this in the app; write to us for anything else.',
        },
        {
          tr: 'Keddy 13 yaşından küçük çocuklar için tasarlanmadı; 13 yaşından küçüksen bir yetişkinle birlikte kullan.',
          en: 'Keddy isn’t designed for children under 13; if you are under 13, use it together with an adult.',
        },
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: { tr: 'Kullanım koşulları ve topluluk kuralları', en: 'Terms of use and community rules' },
  intro: {
    tr: 'Keddy’yi kullanarak bu kurallara uymayı kabul edersin. Amaç basit: kedilere ve insanlara saygı.',
    en: 'By using Keddy you agree to these rules. The idea is simple: respect cats and people.',
  },
  sections: [
    {
      title: { tr: 'Kedilere saygı', en: 'Respect the cats' },
      body: [
        {
          tr: 'Kediye dokunma, kovalama, yemle kandırma; flaş kullanma. Fotoğraf için kediyi yerinden oynatma, yavrularını rahatsız etme. Yol ve trafikte önce kendi güvenliğine dikkat et.',
          en: 'Don’t touch, chase or lure cats with food, and don’t use flash. Never move a cat or disturb kittens for a photo. On roads, watch out for your own safety first.',
        },
        {
          tr: 'Keddy’yi kedilere zarar vermek, onları toplamak ya da yerlerini kötü niyetli kişilere göstermek için kullanma.',
          en: 'Don’t use Keddy to harm or round up cats, or to point people with bad intentions to them.',
        },
      ],
    },
    {
      title: { tr: 'Fotoğraflar', en: 'Photos' },
      body: [
        {
          tr: 'Yalnızca kediyi çek. Fotoğrafta insan yüzü, tanınabilir kişi, araç plakası, kapı numarası ya da evlerin içi olmasın. Bunları içeren fotoğraflar silinir.',
          en: 'Photograph the cat only. No faces or recognisable people, licence plates, door numbers or the inside of homes. Photos showing these are removed.',
        },
        {
          tr: 'Fotoğraflar uygulamanın kamerasıyla o an çekilir; başkasının fotoğrafını kullanma. Fotoğrafının hakları sende kalır; paylaştığında Keddy’nin onu uygulamada göstermesine izin vermiş olursun.',
          en: 'Photos are taken live with the app’s camera; don’t use other people’s pictures. You keep the rights to your photo; by sharing it you let Keddy show it in the app.',
        },
      ],
    },
    {
      title: { tr: 'Yorumlar ve adlar', en: 'Comments and names' },
      body: [
        {
          tr: 'Nazik ol. Küfür, hakaret, taciz, nefret söylemi, kişisel bilgi paylaşımı, reklam ve spam yasak. Kedilere verdiğin adlar ve kullanıcı adın da bu kurallara uymalı; uygunsuz isimler süzgeçten geçmez, kediyi sık görenler ismini değiştirebilir.',
          en: 'Be kind. Swearing, insults, harassment, hate speech, sharing personal information, ads and spam are not allowed. Cat names and your username must follow these rules too; unsuitable names are filtered out, and people who see a cat often can rename it.',
        },
        {
          tr: 'Küfür, hakaret, açık adres, telefon numarası ya da e-posta içeren yorumlar yayınlanmaz; süzgeçten kaçan bir yorumu “Bildir” ile bildirebilirsin, 3 kişi bildirince gizlenir. Uygulamada gördüğün yanlış ya da çift kayıtları bildir. Kurallara uymayan içerikleri ve hesapları haber vermeden kaldırabiliriz.',
          en: 'Comments with swearing, insults, street addresses, phone numbers or emails aren’t published; if one slips through, tap “Report” and it’s hidden after 3 people report it. Report wrong or duplicate records you see in the app. We may remove content and accounts that break the rules without notice.',
        },
      ],
    },
    {
      title: { tr: 'Yardım bilgisi ve sorumluluk', en: 'Help information and liability' },
      body: [
        {
          tr: 'Keddy veteriner tavsiyesi vermez ve kurtarma sözü vermez. Yardım ekranındaki numaralar resmî kaynaklardan derlenmiştir ama değişebilir; acil durumda 112’yi, yaralı sokak hayvanı için İBB Alo 153’ü ara.',
          en: 'Keddy doesn’t give veterinary advice or promise rescues. Numbers on the Help screen come from official sources but may change; in an emergency call 112, and for an injured street animal call İBB Alo 153.',
        },
        {
          tr: 'Rotalar ve semt bilgileri genel bilgidir; saat, ücret ve yol durumunu gitmeden kontrol et. Keddy ücretsiz ve gönüllü bir hizmettir; olduğu gibi sunulur, kesintisiz çalışacağı garanti edilmez, değişebilir ya da kapanabilir.',
          en: 'Routes and neighbourhood notes are general information; check hours, prices and conditions before you go. Keddy is a free, volunteer service provided as is, with no guarantee it will always work; it may change or close.',
        },
        {
          tr: 'Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır. Koşullar değişirse bu sayfanın tarihi güncellenir.',
          en: 'These terms are governed by the laws of the Republic of Türkiye. If they change, the date on this page is updated.',
        },
      ],
    },
  ],
};
