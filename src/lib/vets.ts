// Yardım ekranındaki "yakındaki veterinerler" bağlantısı.
// Eskiden OpenStreetMap aramasına "veterinary" yazıp konumu yalnızca adresin #map kısmında veriyorduk;
// OSM araması o görünümü dikkate almıyor ve dünyanın başka bir yerindeki sonuçları açıyordu.
// Artık harita servisine arama merkezini (enlem, boylam, yakınlaştırma) doğrudan veriyoruz.
// Konum yoksa İstanbul geneli açılır.
import { isApplePlatform } from './directions';
import { ISTANBUL_CENTER, type LatLng } from './geo';

const fmt = (n: number) => n.toFixed(5);

export function vetsUrl(pos: LatLng | null, apple = isApplePlatform()): string {
  const at = pos ?? ISTANBUL_CENTER;
  const zoom = pos ? 15 : 12;
  const ll = `${fmt(at.lat)},${fmt(at.lng)}`;
  if (apple) return `https://maps.apple.com/?q=${encodeURIComponent('veteriner')}&sll=${ll}&z=${zoom}`;
  const q = pos ? 'veteriner' : 'veteriner İstanbul';
  return `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${ll},${zoom}z`;
}
