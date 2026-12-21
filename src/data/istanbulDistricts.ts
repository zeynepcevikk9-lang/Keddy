// İstanbul'un 39 ilçesi: ilçe kartpostalları için statik, hafif veri.
// Konumdan ilçe bulmak için sınır çokgeni yerine her ilçeye birkaç "çapa" noktası verilir;
// bir görme en yakın çapanın ilçesine sayılır. Büyük ilçelerde ve Boğaz kıyısında birden çok çapa var
// (iki yakadaki çapalar Boğaz'ı kabaca ikiye böler). Bu yaklaşık bir eşleşmedir: ilçe sınırına çok
// yakın kediler komşu ilçeye düşebilir. Harici API ya da anahtar gerekmez.
//
// AYNI ÇAPALAR sunucuda da var: supabase/migrations/0010_district_postcards.sql (district_anchors).
// Bir çapayı değiştirirsen orayı da değiştir; tests/postcards.test.ts ikisinin aynı olduğunu denetler.
//
// Simgeler yalnızca genel bilinen ve doğrulanabilir yerlerdir. Emin olunmayan ilçelerde genel bir
// tema (deniz kıyısı, orman, mahalle, göl) kullanılır ve hiçbir iddia yazılmaz. İbadet yeri yok.

import type { MomentId } from '../lib/moments';

export type Motif =
  | 'galata' // Galata Kulesi
  | 'maiden' // Kız Kulesi
  | 'aqueduct' // Bozdoğan Kemeri
  | 'bridge' // Boğaz köprüsü
  | 'ferry' // vapur
  | 'fortress' // hisar
  | 'lighthouse' // deniz feneri
  | 'island' // ada, çam
  | 'plane' // havalimanı
  | 'shipyard' // tersane, vinç ve gemi
  | 'cablecar' // teleferik
  | 'towers' // gökdelenler
  | 'lake' // göl ve sazlar
  | 'forest' // orman
  | 'sea' // deniz kıyısı, martı
  | 'archBridge' // taş kemer köprü
  | 'houses'; // mahalle evleri

/**
 * Yumuşak pastel renk takımları (dergi kartpostalı): gökyüzü geçişi, güneş, su, siluet, yazı, vurgu.
 * Yeşil ton yok (tests/accessoryCatalog.test.ts bunu denetler).
 */
export const PALETTES = [
  // 0: Haliç sabahı, altın kum
  { id: 'gold', sky: ['#F6E6CB', '#F1CBA2'], sun: '#FFF5E1', sea: '#A9BEDC', deep: '#41507A', ink: '#22304F', accent: '#C4813A' },
  // 1: Galata akşamı, mercan
  { id: 'coral', sky: ['#F8DDD3', '#EEAA9B'], sun: '#FFF0DE', sea: '#AFC0DE', deep: '#4B3F69', ink: '#2A2747', accent: '#CF5F4B' },
  // 2: Boğaz sisi, açık mavi
  { id: 'mist', sky: ['#DCE6F3', '#F3E2D4'], sun: '#FFF8EE', sea: '#93ACD1', deep: '#2F4A73', ink: '#1E3150', accent: '#3F6EA8' },
  // 3: Lavanta alacakaranlık
  { id: 'dusk', sky: ['#E7DBEC', '#F0C7C4'], sun: '#FFEBD8', sea: '#A3A5CE', deep: '#3C3663', ink: '#28264A', accent: '#AE5F7E' },
] as const;
export type Palette = (typeof PALETTES)[number];

export type District = {
  id: string;
  name: string; // iki dilde aynı
  side: 'europe' | 'asia';
  anchors: [number, number][]; // [lat, lng]
  aliases: string[]; // içindeki bilinen semtler
  motif: Motif;
  palette: number; // PALETTES dizini
  /** Kartpostalın küçük yazısı. Simge biliniyorsa onun adı, değilse genel bir selam. */
  line: { tr: string; en: string };
  /** Kartpostalı açan "kedi anları" (her biri farklı bir kedi, en az iki farklı gün). */
  moments: MomentId[];
};

const d = (
  id: string,
  name: string,
  side: District['side'],
  anchors: [number, number][],
  motif: Motif,
  palette: number,
  line: [string, string],
  moments: MomentId[],
  aliases: string[] = [],
): District => ({ id, name, side, anchors, motif, palette, line: { tr: line[0], en: line[1] }, moments, aliases });

export const DISTRICTS: District[] = [
  d('adalar', 'Adalar', 'asia', [[40.858, 29.12], [40.876, 29.093], [40.91, 29.052], [40.88, 29.066]], 'island', 2,
    ['Çam kokulu adalardan selamlar', 'Hello from the pine-scented islands'],
    ['water', 'sunbathing', 'sleeping', 'friend'], ['Büyükada', 'Heybeliada', 'Burgazada', 'Kınalıada', 'Princes’ Islands']),
  d('arnavutkoy', 'Arnavutköy', 'europe', [[41.185, 28.74], [41.262, 28.742], [41.15, 28.62]], 'plane', 1,
    ['İstanbul Havalimanı’nın ilçesinden selamlar', 'Hello from the home of Istanbul Airport'],
    ['doorstep', 'fed', 'sleeping', 'car'], ['Hadımköy', 'Boyalık']),
  d('atasehir', 'Ataşehir', 'asia', [[40.984, 29.107], [40.99, 29.125]], 'towers', 3,
    ['Finans merkezinin kulelerinden selamlar', 'Hello from the towers of the finance center'],
    ['shop', 'car', 'drinking', 'grooming']),
  d('avcilar', 'Avcılar', 'europe', [[40.979, 28.721], [41.005, 28.71]], 'sea', 0,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore'],
    ['water', 'fed', 'friend', 'car'], ['Ambarlı', 'Firuzköy']),
  d('bagcilar', 'Bağcılar', 'europe', [[41.039, 28.856], [41.05, 28.83]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['doorstep', 'window', 'fed', 'friend']),
  d('bahcelievler', 'Bahçelievler', 'europe', [[40.999, 28.862], [41.0, 28.84]], 'houses', 2,
    ['Bahçeli sokaklardan selamlar', 'Hello from the garden streets'],
    ['window', 'sunbathing', 'drinking', 'doorstep'], ['Yenibosna', 'Şirinevler']),
  d('bakirkoy', 'Bakırköy', 'europe', [[40.978, 28.872], [40.982, 28.85], [40.958, 28.822], [40.975, 28.79]], 'sea', 2,
    ['Bakırköy sahilinden selamlar', 'Hello from the Bakırköy seaside'],
    ['water', 'shop', 'sleeping', 'fed'], ['Yeşilköy', 'Ataköy', 'Florya']),
  d('basaksehir', 'Başakşehir', 'europe', [[41.093, 28.802], [41.12, 28.77]], 'forest', 0,
    ['Parkların gölgesinden selamlar', 'Hello from the shade of the parks'],
    ['sunbathing', 'friend', 'drinking', 'grooming'], ['Kayaşehir']),
  d('bayrampasa', 'Bayrampaşa', 'europe', [[41.046, 28.9]], 'houses', 3,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['car', 'doorstep', 'fed', 'sleeping']),
  d('besiktas', 'Beşiktaş', 'europe', [[41.043, 29.005], [41.047, 29.027], [41.067, 29.043], [41.077, 29.043], [41.08, 29.01]], 'bridge', 0,
    ['Ortaköy’den, köprünün dibinden selamlar', 'Hello from Ortaköy, under the bridge'],
    ['water', 'stairs', 'shop', 'fed'], ['Ortaköy', 'Bebek', 'Kuruçeşme', 'Levent', 'Etiler', 'Dolmabahçe']),
  d('beykoz', 'Beykoz', 'asia', [[41.134, 29.098], [41.083, 29.067], [41.1, 29.067], [41.115, 29.09], [41.2, 29.2], [41.12, 29.2]], 'fortress', 2,
    ['Anadolu Hisarı’ndan selamlar', 'Hello from Anadolu Hisarı'],
    ['water', 'sunbathing', 'friend', 'grooming'], ['Anadolu Hisarı', 'Kanlıca', 'Paşabahçe', 'Riva', 'Polonezköy']),
  d('beylikduzu', 'Beylikdüzü', 'europe', [[40.982, 28.64], [41.0, 28.65]], 'sea', 1,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore'],
    ['water', 'car', 'drinking', 'sleeping'], ['Gürpınar', 'Yakuplu']),
  d('beyoglu', 'Beyoğlu', 'europe', [[41.026, 28.974], [41.037, 28.977], [41.032, 28.983], [41.042, 28.962]], 'galata', 1,
    ['Galata Kulesi’nin gölgesinden selamlar', 'Hello from the shadow of Galata Tower'],
    ['stairs', 'window', 'shop', 'sleeping'], ['Galata', 'Karaköy', 'Cihangir', 'Taksim', 'İstiklal', 'Şişhane', 'Kasımpaşa', 'Galata Tower']),
  d('buyukcekmece', 'Büyükçekmece', 'europe', [[41.021, 28.585], [41.05, 28.53]], 'archBridge', 0,
    ['Mimar Sinan’ın taş köprüsünden selamlar', 'Hello from Mimar Sinan’s stone bridge'],
    ['water', 'sunbathing', 'friend', 'fed'], ['Mimarsinan', 'Kumburgaz']),
  d('catalca', 'Çatalca', 'europe', [[41.143, 28.461], [41.25, 28.4], [41.1, 28.35]], 'forest', 2,
    ['Orman yollarından selamlar', 'Hello from the forest roads'],
    ['sunbathing', 'doorstep', 'friend', 'grooming']),
  d('cekmekoy', 'Çekmeköy', 'asia', [[41.035, 29.18], [41.07, 29.22]], 'forest', 3,
    ['Ormanlı tepelerden selamlar', 'Hello from the wooded hills'],
    ['sunbathing', 'sleeping', 'drinking', 'doorstep']),
  d('esenler', 'Esenler', 'europe', [[41.043, 28.876]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['doorstep', 'car', 'window', 'fed']),
  d('esenyurt', 'Esenyurt', 'europe', [[41.034, 28.68], [41.06, 28.67]], 'houses', 3,
    ['Kalabalık sokaklardan selamlar', 'Hello from the busy streets'],
    ['shop', 'car', 'fed', 'friend']),
  d('eyupsultan', 'Eyüpsultan', 'europe', [[41.048, 28.934], [41.16, 28.92], [41.18, 28.88], [41.08, 28.94]], 'cablecar', 1,
    ['Pierre Loti teleferiğinden selamlar', 'Hello from the Pierre Loti cable car'],
    ['stairs', 'friend', 'fed', 'sunbathing'], ['Eyüp', 'Pierre Loti', 'Göktürk', 'Kemerburgaz', 'Alibeyköy']),
  d('fatih', 'Fatih', 'europe', [[41.015, 28.95], [41.006, 28.977], [41.029, 28.949], [41.017, 28.97], [41.0, 28.935]], 'aqueduct', 0,
    ['Bozdoğan Kemeri’nin altından selamlar', 'Hello from under the Valens Aqueduct'],
    ['stairs', 'window', 'fed', 'shop'], ['Sultanahmet', 'Eminönü', 'Balat', 'Fener', 'Aksaray', 'Kumkapı', 'Samatya']),
  d('gaziosmanpasa', 'Gaziosmanpaşa', 'europe', [[41.063, 28.912]], 'houses', 2,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['stairs', 'doorstep', 'sleeping', 'fed']),
  d('gungoren', 'Güngören', 'europe', [[41.023, 28.873]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['shop', 'window', 'drinking', 'car']),
  d('kadikoy', 'Kadıköy', 'asia', [[40.99, 29.028], [40.983, 29.026], [40.975, 29.045], [40.965, 29.07], [40.958, 29.09]], 'ferry', 2,
    ['Kadıköy vapurundan selamlar', 'Hello from the Kadıköy ferry'],
    ['water', 'shop', 'fed', 'friend'], ['Moda', 'Ziverbey', 'Fenerbahçe', 'Caddebostan', 'Bostancı', 'Kalamış', 'Yeldeğirmeni']),
  d('kagithane', 'Kağıthane', 'europe', [[41.08, 28.973], [41.1, 28.97]], 'houses', 3,
    ['Dere boyundan selamlar', 'Hello from along the creek'],
    ['car', 'stairs', 'grooming', 'drinking']),
  d('kartal', 'Kartal', 'asia', [[40.906, 29.19], [40.92, 29.22]], 'sea', 3,
    ['Kartal sahilinden selamlar', 'Hello from the Kartal seaside'],
    ['water', 'fed', 'sleeping', 'car']),
  d('kucukcekmece', 'Küçükçekmece', 'europe', [[41.0, 28.78], [41.02, 28.76], [41.04, 28.79]], 'lake', 2,
    ['Küçükçekmece Gölü kıyısından selamlar', 'Hello from the shore of Lake Küçükçekmece'],
    ['water', 'friend', 'drinking', 'sunbathing'], ['Halkalı', 'Sefaköy']),
  d('maltepe', 'Maltepe', 'asia', [[40.935, 29.13], [40.95, 29.15]], 'sea', 1,
    ['Maltepe sahilinden selamlar', 'Hello from the Maltepe seaside'],
    ['water', 'sunbathing', 'friend', 'grooming'], ['Küçükyalı', 'İdealtepe']),
  d('pendik', 'Pendik', 'asia', [[40.877, 29.235], [40.9, 29.3], [40.93, 29.28]], 'plane', 2,
    ['Sabiha Gökçen’in ilçesinden selamlar', 'Hello from the home of Sabiha Gökçen Airport'],
    ['water', 'shop', 'sleeping', 'car'], ['Kurtköy']),
  d('sancaktepe', 'Sancaktepe', 'asia', [[40.99, 29.23], [41.01, 29.25]], 'forest', 0,
    ['Ormanlı tepelerden selamlar', 'Hello from the wooded hills'],
    ['sunbathing', 'doorstep', 'drinking', 'friend']),
  d('sariyer', 'Sarıyer', 'europe', [[41.167, 29.05], [41.085, 29.056], [41.105, 29.054], [41.135, 29.058], [41.11, 29.02], [41.24, 29.03], [41.2, 28.98]], 'fortress', 0,
    ['Rumeli Hisarı’ndan selamlar', 'Hello from Rumeli Hisarı'],
    ['water', 'stairs', 'sunbathing', 'fed'], ['Rumeli Hisarı', 'Emirgan', 'Tarabya', 'Yeniköy', 'Kilyos', 'Maslak', 'İstinye']),
  d('silivri', 'Silivri', 'europe', [[41.074, 28.247], [41.1, 28.1], [41.15, 28.2]], 'sea', 2,
    ['Marmara’nın batı kıyısından selamlar', 'Hello from the western Marmara shore'],
    ['water', 'sleeping', 'friend', 'grooming']),
  d('sultanbeyli', 'Sultanbeyli', 'asia', [[40.965, 29.262]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['doorstep', 'window', 'fed', 'car']),
  d('sultangazi', 'Sultangazi', 'europe', [[41.107, 28.868]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['stairs', 'fed', 'sleeping', 'friend']),
  d('sile', 'Şile', 'asia', [[41.176, 29.612], [41.12, 29.45], [41.08, 29.6]], 'lighthouse', 2,
    ['Şile Feneri’nden selamlar', 'Hello from the Şile Lighthouse'],
    ['water', 'sunbathing', 'grooming', 'friend']),
  d('sisli', 'Şişli', 'europe', [[41.06, 28.987], [41.068, 28.995], [41.05, 28.99]], 'towers', 1,
    ['Şehrin kulelerinden selamlar', 'Hello from the city towers'],
    ['shop', 'car', 'window', 'drinking'], ['Mecidiyeköy', 'Nişantaşı', 'Pangaltı', 'Bomonti']),
  d('tuzla', 'Tuzla', 'asia', [[40.816, 29.3], [40.85, 29.33], [40.87, 29.38]], 'shipyard', 3,
    ['Tersaneler kıyısından selamlar', 'Hello from the shipyard shore'],
    ['water', 'fed', 'sleeping', 'friend']),
  d('umraniye', 'Ümraniye', 'asia', [[41.016, 29.124], [41.04, 29.11]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets'],
    ['car', 'shop', 'window', 'grooming']),
  d('uskudar', 'Üsküdar', 'asia', [[41.023, 29.015], [41.05, 29.05], [41.02, 29.045], [41.035, 29.03], [41.074, 29.058]], 'maiden', 1,
    ['Kız Kulesi’ne bakan sahilden selamlar', 'Hello from the shore facing the Maiden’s Tower'],
    ['water', 'stairs', 'friend', 'drinking'], ['Kız Kulesi', 'Maiden’s Tower', 'Çengelköy', 'Kuzguncuk', 'Beylerbeyi', 'Kandilli', 'Altunizade']),
  d('zeytinburnu', 'Zeytinburnu', 'europe', [[40.994, 28.904], [41.005, 28.91]], 'sea', 3,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore'],
    ['water', 'shop', 'fed', 'window']),
];

const BY_ID = new Map(DISTRICTS.map((x) => [x.id, x]));

export function districtById(id: string | null | undefined): District | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/**
 * Uzaklık ölçüsü: düz (eşdikdörtgen) yaklaşım, boylam farkı cos(41°) ile kısaltılır.
 * Sunucudaki district_for() ile birebir aynı formül (aynı sabit, aynı eşitlik kuralı).
 */
export const LNG_SCALE = 0.7547;

/** Bir noktanın ilçesi: en yakın çapanın ilçesi. Eşitlikte ilçe kimliği alfabetik önce gelen kazanır. */
export function districtFor(p: { lat: number; lng: number }): District {
  let best = DISTRICTS[0];
  let bestD = Infinity;
  for (const dist of DISTRICTS) {
    for (const [lat, lng] of dist.anchors) {
      const dy = p.lat - lat;
      const dx = (p.lng - lng) * LNG_SCALE;
      const dd = dy * dy + dx * dx;
      if (dd < bestD || (dd === bestD && dist.id < best.id)) {
        best = dist;
        bestD = dd;
      }
    }
  }
  return best;
}

/** İlçeler, Türkçe alfabe sırasıyla (albüm düzeni). */
export const DISTRICTS_SORTED = [...DISTRICTS].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
