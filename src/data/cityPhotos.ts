// Giriş ekranı ve Keşfet'in üstündeki gerçek İstanbul fotoğrafları; günün saatine göre değişir (public/photos/sehir/).
// Renkleri uygulamanın paletine yaklaştırıldı. Yeni fotoğraf: dosyayı koy, buraya bir satır ekle, kaynağını CREDITS.md'ye yaz.
import type { DayPart } from '../lib/dayPart';
import type { SceneImage } from './sceneArt';

const photo = (file: string, by: string, place: [string, string], alt: [string, string], focus = '50% 60%'): SceneImage => ({
  src: `photos/sehir/${file}.webp`,
  credit: `Foto: ${by}`,
  place: { tr: place[0], en: place[1] },
  alt: { tr: alt[0], en: alt[1] },
  focus,
});

const TOWER: [string, string] = ['Kız Kulesi', 'Maiden’s Tower'];
const BRIDGE: [string, string] = ['Boğaz Köprüsü', 'Bosphorus Bridge'];

export const CITY_PHOTOS = {
  towerMorning: photo('kiz-kulesi-sabah', 'Arild Vågen · CC BY-SA 3.0', TOWER, ['Puslu bir havada Kız Kulesi ve martılar', 'The Maiden’s Tower and gulls on a hazy day']),
  yali: photo('yali', 'Wolf · CC BY-SA 3.0', ['Boğaz yalısı', 'Bosphorus mansion'], ['Boğaz kıyısında beyaz ahşap bir yalı', 'A white wooden mansion on the Bosphorus']),
  galataMorning: photo('galata-sabah', 'Jorge Láscar · CC BY 2.0', ['Galata', 'Galata'], ['Bulutlu gökyüzünün altında Galata Kulesi ve çatılar', 'Galata Tower and rooftops under a cloudy sky'], '50% 40%'),
  station: photo('haydarpasa', 'Hasan Ataizi', ['Haydarpaşa', 'Haydarpaşa'], ['Deniz kıyısında Haydarpaşa Garı', 'Haydarpaşa station by the sea']),
  karakoy: photo('karakoy', 'Arild Vågen · CC BY-SA 3.0', ['Karaköy', 'Karaköy'], ['Karaköy kıyısında vapurlar, tepede Galata Kulesi', 'Ferries at Karaköy with Galata Tower on the hill'], '50% 50%'),
  balat: photo('balat-evler', 'Jwslubbock · CC BY-SA 4.0', ['Balat', 'Balat'], ['Balat’ta turkuaz ve kırmızı iki eski ev', 'Two old houses in Balat, one turquoise, one red']),
  bridge: photo('kopru', 'Mike Peel · CC BY-SA 4.0', BRIDGE, ['Boğaz Köprüsü’nün ayağı ve açık gökyüzü', 'A pier of the Bosphorus Bridge against a clear sky']),
  towerEvening: photo('kiz-kulesi-aksam', 'Mister No · CC BY 3.0', TOWER, ['Gün batımında Kız Kulesi', 'The Maiden’s Tower at sunset']),
  ferry: photo('vapur-aksam', 'Tarikkaanmuslu · CC BY-SA 4.0', ['Boğaz’da vapur', 'Bosphorus ferry'], ['Gün batımında Boğaz’dan geçen vapur', 'A ferry crossing the Bosphorus at sunset'], '50% 50%'),
  bridgeEvening: photo('kopru-aksam', 'Mike Peel · CC BY-SA 4.0', BRIDGE, ['Akşam ışığında Boğaz Köprüsü ve kıyıdaki yalılar', 'The Bosphorus Bridge and waterside houses in evening light']),
  towerNight: photo('kiz-kulesi-gece', 'Habip Kocak · CC BY 3.0', TOWER, ['Gece ışıklandırılmış Kız Kulesi', 'The Maiden’s Tower lit up at night']),
  galataNight: photo('galata-gece', 'Jaba1977 · CC BY-SA 4.0', ['Galata Kulesi', 'Galata Tower'], ['Gece ışıklandırılmış Galata Kulesi', 'Galata Tower lit up at night'], '50% 45%'),
  streetNight: photo('beyoglu-gece', 'Jwslubbock · CC BY-SA 4.0', ['Gece sokağı', 'A street at night'], ['Gece sokak lambasıyla aydınlanan eski bir İstanbul sokağı', 'An old Istanbul street under lamplight']),
  galata: photo('galata', 'Jorge Láscar · CC BY 2.0', ['Galata Kulesi', 'Galata Tower'], ['Mavi gökyüzünde Galata Kulesi', 'Galata Tower against a blue sky'], '50% 30%'),
};
const P = CITY_PHOTOS;

/** Giriş ekranının fotoğrafı. */
export const GATE_PHOTO: Record<DayPart, SceneImage> = { morning: P.galataMorning, day: P.galata, evening: P.ferry, night: P.galataNight };

/** Keşfet'in üstünde sırayla geçenler. */
export const HOME_PHOTOS: Record<DayPart, SceneImage[]> = {
  morning: [P.towerMorning, P.yali, P.galataMorning],
  day: [P.station, P.karakoy, P.balat, P.bridge],
  evening: [P.towerEvening, P.ferry, P.bridgeEvening],
  night: [P.towerNight, P.galataNight, P.streetNight],
};
