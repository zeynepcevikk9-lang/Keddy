// "Kedi anları": eskiden yakalarken seçilen etiket (ör. uyuyan kedi). Artık sorulmaz; eski görmelerde duranlar
// haftalık özette yazılır.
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
