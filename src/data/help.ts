// Yardım ekranındaki acil numaralar.
// Her numara resmî kaynaktan kontrol edildi (`source`, `sourceUrl`, `checkedAt`); yeni numara eklerken aynı kuralı izle
// (tests/help.test.ts bunu denetler). Ekran bilerek kısa: aranacak yeri olmayan bilgi kartı eklenmez.
export type HelpEntry = {
  id: string;
  title: { tr: string; en: string };
  body: { tr: string; en: string };
  phone: string;
  source: string;
  sourceUrl: string;
  checkedAt: string; // YYYY-AA-GG
};

export const HELP_ENTRIES: HelpEntry[] = [
  {
    id: 'alo153',
    title: { tr: 'Yaralı ya da hasta kedi', en: 'Injured or sick cat' },
    body: {
      tr: 'İBB Alo 153’ü ara; kedinin yerini ve kendi numaranı söyle. Nöbetçi veteriner ekibi 7/24 çalışıyor.',
      en: 'Call the city’s Alo 153 line and give the cat’s location and your phone number. The vet team is on call 24/7.',
    },
    phone: '153',
    source: 'İBB Veteriner Hizmetleri',
    sourceUrl: 'https://tarim.ibb.istanbul/veteriner-hizmetleri-mudurlugu/sikca-sorulan-sorular/64/sokak-kopegine-araba-carpti-kacti-yarali-yatiyor-onu-alabilir-misiniz.html',
    checkedAt: '2026-12-15',
  },
  {
    id: 'abuse',
    title: { tr: 'Kediye şiddet', en: 'Cruelty to a cat' },
    body: {
      tr: 'Hayvana şiddet suçtur. Acil durumda 112’yi ara.',
      en: 'Cruelty to animals is a crime in Türkiye. In an emergency call 112.',
    },
    phone: '112',
    source: 'T.C. İçişleri Bakanlığı',
    sourceUrl: 'https://www.icisleri.gov.tr/haydi-uygulamasi-2-yasinda',
    checkedAt: '2026-12-15',
  },
];
