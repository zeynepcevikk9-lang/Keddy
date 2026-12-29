// İlk karşılama, Koleksiyon, Profil, Görevler ve Seviyeler'in İstanbul görselleri: gerçek fotoğraflardan kesilip ebruyla aynı boyada işlenmiş kolajlar.
// (Giriş ve Keşfet gerçek fotoğraf gösterir: cityPhotos.ts.) Her ekranın görseli ayrıdır ve dört hâli vardır: public/photos/sahne/<ad>-<morning|day|evening|night>.webp
// Yeni görsel: dört dosyayı koy, buraya bir satır ekle, kaynak fotoğrafları CREDITS.md dosyasına yaz.
import type { DayPart } from '../lib/dayPart';

type Text = { tr: string; en: string };
export type SceneName = keyof typeof SCENES;
export type SceneImage = { src: string; alt: Text; place: Text; credit: string; focus: string };

/** Kaynak fotoğraflar (CC lisansları künyeyi zorunlu tutar). */
const BY = {
  ferry: 'Ail Subway · CC BY-SA 4.0',
  gull: 'Mufeedtt213 · CC BY-SA 4.0',
  gull2: 'İsabellew14 · CC BY-SA 4.0',
  boat: 'Jorge Franganillo · CC BY 4.0',
  balat: 'Jwslubbock · CC BY-SA 4.0',
  tram: 'Nan Palmero · CC BY 2.0',
  simit: 'Benreis · CC BY-SA 4.0',
  pier: 'CeeGee · CC BY-SA 4.0',
  tea: 'eXploration Etoile · CC0',
};

type Scene = { alt: Text; place: Text; by: (keyof typeof BY)[]; focus: string };
const scene = (tr: string, en: string, place: Text, by: Scene['by'], focus = '50% 60%'): Scene => ({ alt: { tr, en }, place, by, focus });

export const SCENES = {
  karsilama: scene('Ebru üstünde bir bardak çay ve denizde vapur', 'A glass of tea on marbled paper with a ferry at sea', { tr: 'Vapurda çay', en: 'Tea on the ferry' }, ['tea', 'ferry'], '50% 70%'),
  koleksiyon: scene('Ebru üstünde Balat’ın sıra evleri', 'A row of Balat houses on marbled paper', { tr: 'Balat', en: 'Balat' }, ['balat']),
  profil: scene('Ebru üstünde İstiklal’in kırmızı tramvayı ve martı', 'The red İstiklal tram on marbled paper with a gull', { tr: 'İstiklal', en: 'İstiklal' }, ['tram', 'gull']),
  gorevler: scene('Ebru üstünde bir simit arabası ve martı', 'A simit cart on marbled paper with a gull', { tr: 'Simitçi', en: 'Simit cart' }, ['simit', 'gull2']),
  seviyeler: scene('Ebru denizin kıyısında eski Kadıköy iskelesi ve bir tekne', 'The old Kadıköy pier by a marbled sea with a boat', { tr: 'Kadıköy iskelesi', en: 'Kadıköy pier' }, ['pier', 'boat']),
};

/** Ekranın o saatteki görseli. Yalnızca bu dosya indirilir, öteki saatlerinki değil. */
export function sceneImage(name: SceneName, part: DayPart): SceneImage {
  const { alt, place, by, focus } = SCENES[name];
  return { src: `photos/sahne/${name}-${part}.webp`, alt, place, focus, credit: `Foto: ${by.map((k) => BY[k]).join(', ')} (ebru kolajı)` };
}
