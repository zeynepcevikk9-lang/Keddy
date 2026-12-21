// "Kedi anları": yakalarken seçilen isteğe bağlı etiket (ör. uyuyan kedi, merdivende kedi).
// İlçe kartpostalları bu anlarla açılır (src/lib/postcards.ts). Yapay zekâ denetimi yok;
// kurallar (her an farklı kedi, en az iki gün, sunucu saati) hileyi zorlaştırır.
// Liste sunucudaki CHECK kuralıyla aynı: supabase/migrations/0010_district_postcards.sql.

export const MOMENTS = [
  'sleeping', // uyuyan
  'drinking', // su içen
  'fed', // mama yiyen / beslenen
  'stairs', // merdivende
  'window', // pencerede
  'friend', // arkadaşıyla
  'sunbathing', // güneşlenen
  'shop', // dükkân kedisi
  'water', // deniz/göl kıyısında
  'car', // araba üstünde
  'doorstep', // kapı önünde
  'grooming', // yalanan
] as const;
export type MomentId = (typeof MOMENTS)[number];

export function isMoment(v: unknown): v is MomentId {
  return typeof v === 'string' && (MOMENTS as readonly string[]).includes(v);
}

/** İstanbul takvim günü (UTC+3, yaz saati yok): "2026-12-17". Sunucu saatiyle yazılan createdAt'ten. */
export function istanbulDay(iso: string): string {
  return new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10);
}
