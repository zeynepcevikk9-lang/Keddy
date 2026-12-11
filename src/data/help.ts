// Yardım ekranı için sabit liste.
// ÖNEMLİ: Numara ve saatlerin hiçbiri henüz resmî kaynaktan doğrulanmadı.
// Yayından önce her girişe `verified: true`, `source` ve `checkedAt` eklenmeli.
export type HelpEntry = {
  id: string;
  title: { tr: string; en: string };
  body: { tr: string; en: string };
  phone?: string; // yalnızca doğrulanınca arama düğmesi aktif olur
  verified: boolean;
  source?: string;
  checkedAt?: string; // YYYY-AA-GG
  action?: 'copyInfo' | 'findVets';
};

export const HELP_ENTRIES: HelpEntry[] = [
  {
    id: 'alo153',
    title: { tr: 'Alo 153 (İBB çağrı merkezi)', en: 'Alo 153 (Istanbul municipality call center)' },
    body: {
      tr: 'Aramadan önce konum ve durum metnini kopyala; çağrı merkezi adres ve iletişim bilgisi istiyor.',
      en: 'Copy the location and status text before calling; the call center asks for an address and contact details.',
    },
    phone: '153',
    verified: false,
    action: 'copyInfo',
  },
  {
    id: 'district',
    title: { tr: 'İlçe belediyesi veteriner birimi', en: 'District municipality vet unit' },
    body: {
      tr: 'Konuma göre doğru ilçe ve telefon burada gösterilecek. Liste resmî kaynaklardan derlenince eklenecek.',
      en: 'The right district and phone will be shown here by location, once the list is compiled from official sources.',
    },
    verified: false,
  },
  {
    id: 'vets',
    title: { tr: 'Yakın veterinerler ve 7/24 klinikler', en: 'Nearby vets and 24/7 clinics' },
    body: {
      tr: 'Konumunu kullanarak haritada yakındaki veterinerleri açar. Açık olup olmadıklarını aramadan önce kontrol et.',
      en: 'Opens nearby vets on a map using your location. Check opening hours before you go.',
    },
    verified: false,
    action: 'findVets',
  },
  {
    id: 'vetbus',
    title: { tr: 'Mobil klinik (Vetbüs)', en: 'Mobile clinic (Vetbüs)' },
    body: {
      tr: 'Güzergâh ve saat bilgisi resmî kaynaktan doğrulanınca eklenecek.',
      en: 'Route and hours will be added once verified from an official source.',
    },
    verified: false,
  },
  {
    id: 'volunteers',
    title: { tr: 'Gönüllü gruplar ve dernekler', en: 'Volunteer groups and associations' },
    body: {
      tr: 'Kendi isteğiyle listeye katılan gruplar burada yer alacak.',
      en: 'Groups that opt in will be listed here.',
    },
    verified: false,
  },
];
