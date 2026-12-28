// Rehber sayfalarının adresleri. Yayına çıkan adres değiştirilmemeli: Google'daki ve paylaşılmış bağlantılar kırılır.
// Yeni rota eklenince buraya da bir satır eklenir (tests/seo.test.ts eksiği yakalar). Semtlerin adresi Hood.id'dir.

export type Slug = { tr: string; en: string };

export const ROUTE_SLUGS: Record<string, Slug> = {
  'galata-stairs': { tr: 'galata-merdivenleri', en: 'galata-stairways' },
  peninsula: { tr: 'tarihi-yarimada', en: 'historic-peninsula' },
  'cihangir-cukurcuma': { tr: 'cihangir-cukurcuma', en: 'cihangir-cukurcuma' },
  'fener-balat': { tr: 'fener-balat', en: 'fener-balat' },
  'kadikoy-moda': { tr: 'kadikoy-moda', en: 'kadikoy-moda' },
  'uskudar-shore': { tr: 'uskudar-sahili-kiz-kulesi', en: 'uskudar-shore-maidens-tower' },
  'besiktas-ortakoy': { tr: 'besiktas-ortakoy', en: 'besiktas-ortakoy' },
  bazaars: { tr: 'kapalicarsi-misir-carsisi', en: 'grand-bazaar-spice-bazaar' },
  'topkapi-sirkeci': { tr: 'topkapi-sirkeci', en: 'topkapi-sirkeci' },
  'sultanahmet-quiet': { tr: 'sultanahmet-arka-sokaklar', en: 'sultanahmet-back-streets' },
  'karakoy-shore': { tr: 'karakoy-findikli', en: 'karakoy-findikli' },
  istiklal: { tr: 'istiklal-caddesi', en: 'istiklal-avenue' },
  'kadikoy-murals': { tr: 'haydarpasa-bahariye', en: 'haydarpasa-bahariye' },
  'moda-kalamis': { tr: 'moda-kalamis', en: 'moda-kalamis' },
  kuzguncuk: { tr: 'uskudar-kuzguncuk', en: 'uskudar-kuzguncuk' },
  'dolmabahce-besiktas': { tr: 'dolmabahce-yildiz-parki', en: 'dolmabahce-yildiz-park' },
  'ortakoy-bebek': { tr: 'ortakoy-bebek', en: 'ortakoy-bebek' },
  'two-continents': { tr: 'eminonu-kadikoy-vapur', en: 'eminonu-kadikoy-ferry' },
  chora: { tr: 'fener-kariye', en: 'fener-chora' },
  'eyup-pierre-loti': { tr: 'eyup-pierre-loti', en: 'eyup-pierre-loti' },
  buyukada: { tr: 'buyukada', en: 'buyukada' },
};

/** Adreslerin ilk parçası. */
export const DIRS = {
  guide: { tr: 'istanbul-sokak-kedileri/', en: 'en/istanbul-street-cats/' },
  hoods: { tr: 'semtler/', en: 'en/neighbourhoods/' },
  routes: { tr: 'rotalar/', en: 'en/routes/' },
} satisfies Record<string, Slug>;
