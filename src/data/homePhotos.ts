// Keşfet'in üstünde sırayla geçen fotoğraflar. Ekranı dolduracak kadar büyük olanlar seçildi (en az 600 px yükseklik).
import type { DayPart } from '../lib/dayPart';
import { GATE_PHOTOS } from './heroPhotos';
import { PHOTOS, type PlacePhoto } from './placePhotos';

export type HomePhoto = Pick<PlacePhoto, 'src' | 'alt' | 'credit' | 'focus'> & { place: { tr: string; en: string } };

const at = (photo: Omit<HomePhoto, 'place'>, tr: string, en: string, focus = photo.focus): HomePhoto => ({ ...photo, focus, place: { tr, en } });

const galata = at(PHOTOS['galata-karakoy'], 'Karaköy', 'Karaköy', '50% 40%');
const tower = at(PHOTOS['kiz-kulesi'], 'Kız Kulesi', 'Maiden’s Tower');
const shore = at(GATE_PHOTOS[0], 'Marmara kıyısı', 'Marmara shore', '28% 60%');
const balat = at(PHOTOS.balat, 'Balat', 'Balat');
const island = at(PHOTOS['buyukada-kedi'], 'Büyükada', 'Büyükada', '22% 40%');
const pier = at(PHOTOS['ortakoy-iskele'], 'Ortaköy', 'Ortaköy');
const bench = at(PHOTOS['topkapi-kedi'], 'Topkapı Sarayı bahçesi', 'Topkapı Palace garden');
const shop = at(PHOTOS['cihangir-kedi'], 'Cihangir', 'Cihangir');
const street = at(PHOTOS.cukurcuma, 'Çukurcuma', 'Çukurcuma');

export const HOME_PHOTOS: Record<DayPart, HomePhoto[]> = {
  morning: [tower, shore, balat, bench],
  day: [galata, shore, balat, island, pier],
  evening: [galata, island, tower, shore],
  night: [street, shop],
};
