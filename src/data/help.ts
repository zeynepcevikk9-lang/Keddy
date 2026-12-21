// Yardım ekranı için sabit liste.
// Telefon numarası olan her giriş resmî kaynaktan kontrol edildi (`source`, `sourceUrl`, `checkedAt`).
// Arama düğmesi yalnızca `verified: true` olan numaralarda görünür; yeni numara eklerken aynı kuralı izle
// (tests/help.test.ts bunu denetler).
export type HelpEntry = {
  id: string;
  title: { tr: string; en: string };
  body: { tr: string; en: string };
  phone?: string; // yalnızca doğrulanınca arama düğmesi aktif olur
  verified: boolean;
  source?: string;
  sourceUrl?: string;
  checkedAt?: string; // YYYY-AA-GG
  action?: 'copyInfo' | 'findVets';
};

export const HELP_ENTRIES: HelpEntry[] = [
  {
    id: 'alo153',
    title: { tr: 'Yaralı ya da hasta kedi: Alo 153', en: 'Injured or sick cat: Alo 153' },
    body: {
      tr: 'İBB Alo 153 Çözüm Merkezi’ni ara; olay yerinin adresini ve kedinin yanında bekleyen kişinin iletişim bilgisini ver. İBB’nin 7/24 nöbetçi veteriner ekibi yaralı ve tedaviye muhtaç sokak hayvanlarını alıp tedavi ediyor. Aramadan önce konum ve durum metnini kopyalayabilirsin.',
      en: 'Call the Istanbul Municipality (İBB) Alo 153 line and give the address and the contact details of the person waiting with the cat. İBB’s 24/7 on-call vet team picks up and treats injured or sick street animals. You can copy the location and status text before calling.',
    },
    phone: '153',
    verified: true,
    source: 'İBB Veteriner Hizmetleri Şube Müdürlüğü, Sıkça Sorulan Sorular',
    sourceUrl: 'https://tarim.ibb.istanbul/veteriner-hizmetleri-mudurlugu/sikca-sorulan-sorular/64/sokak-kopegine-araba-carpti-kacti-yarali-yatiyor-onu-alabilir-misiniz.html',
    checkedAt: '2026-12-15',
    action: 'copyInfo',
  },
  {
    id: 'abuse',
    title: { tr: 'Kediye şiddet ya da eziyet: 112 veya HAYDİ', en: 'Cruelty to a cat: 112 or HAYDİ' },
    body: {
      tr: 'Hayvana şiddet, eziyet, zehirleme, aç bırakma ya da trafikte çarpıp kaçma suçtur. Acil durumda 112’yi ara (polis ve jandarma imdat 112’de birleşti). Emniyet ve Jandarma’nın HAYDİ (Hayvan Durum İzleme) uygulamasından da ihbar edebilirsin.',
      en: 'Hurting, poisoning or starving an animal, or hitting one with a car and driving off, is a crime in Türkiye. In an emergency call 112 (police and gendarmerie emergency lines are now 112). You can also report through HAYDİ, the police and gendarmerie animal protection app.',
    },
    phone: '112',
    verified: true,
    source: 'T.C. İçişleri Bakanlığı: “Tüm Acil Numaralar 112’de Toplandı” ve “HAYDİ Uygulaması 2 Yaşında”',
    sourceUrl: 'https://www.icisleri.gov.tr/haydi-uygulamasi-2-yasinda',
    checkedAt: '2026-12-15',
  },
  {
    id: 'vets',
    title: { tr: 'Yakın veterinerler ve 7/24 klinikler', en: 'Nearby vets and 24/7 clinics' },
    body: {
      tr: 'Konumunu paylaşırsan yakındaki, paylaşmazsan İstanbul’daki veterinerleri Google ya da Apple Haritalar’da açar. Açık olup olmadıklarını gitmeden önce telefonla sor.',
      en: 'Opens vets near you in Google or Apple Maps if you share your location, otherwise vets across Istanbul. Call ahead to check they are open.',
    },
    verified: true,
    action: 'findVets',
  },
  {
    id: 'vetbus',
    title: { tr: 'Gezici klinik (Vetbüs)', en: 'Mobile clinic (Vetbüs)' },
    body: {
      tr: 'İBB’nin gezici veteriner aracı her gün farklı bir ilçeye gidiyor; programı Alo 153’e gelen taleplere göre yapılıyor. Mahallendeki kediler için de Alo 153’ten talep edebilirsin.',
      en: 'İBB’s mobile vet van visits a different district every day, planned from requests made to Alo 153. You can request a visit for your neighbourhood’s cats through Alo 153 too.',
    },
    verified: true,
    source: 'İBB Tarımsal Hizmetler Dairesi: “Vetbüs ile Sokak Hayvanlarına Sağlık Taraması Hizmeti”',
    sourceUrl: 'https://tarim.ibb.istanbul/tr/haberler/3431/vetbus-ile-sokak-hayvanlarina-saglik-taramasi-hizmeti.html',
    checkedAt: '2026-12-15',
  },
  {
    id: 'district',
    title: { tr: 'İlçe belediyesi', en: 'District municipality' },
    body: {
      tr: 'İlçe belediyelerinin çoğunun kendi veteriner birimi var. Güncel telefonu belediyenin resmî sitesinden bul; Keddy ilçe numaralarını listelemiyor, çünkü sık değişiyorlar.',
      en: 'Most district municipalities have their own vet unit. Find the current number on the municipality’s official website; Keddy doesn’t list district numbers because they change often.',
    },
    verified: true,
  },
];
