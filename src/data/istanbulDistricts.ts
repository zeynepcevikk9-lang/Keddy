// İstanbul'un 39 ilçesi: kedi pasaportu ve ilçe kartpostalları için statik, hafif veri.
// Konumdan ilçe bulmak için sınır çokgeni yerine her ilçeye birkaç "çapa" noktası verilir;
// bir kedi en yakın çapanın ilçesine sayılır. Büyük ilçelerde birden çok çapa var.
// Bu yaklaşık bir eşleşmedir: ilçe sınırına çok yakın kediler komşu ilçeye düşebilir.
// Harici API ya da anahtar gerekmez.
//
// Simgeler yalnızca genel bilinen ve doğrulanabilir yerlerdir. Emin olunmayan ilçelerde
// genel bir tema (deniz kıyısı, orman, mahalle, göl) kullanılır ve hiçbir iddia yazılmaz.

export type Motif =
  | 'galata' // Galata Kulesi
  | 'maiden' // Kız Kulesi
  | 'aqueduct' // Bozdoğan Kemeri
  | 'bridge' // Boğaz köprüsü
  | 'ferry' // vapur
  | 'fortress' // hisar
  | 'lighthouse' // deniz feneri
  | 'island' // ada, çam ve bisiklet
  | 'plane' // havalimanı
  | 'shipyard' // tersane, gemi
  | 'cablecar' // teleferik
  | 'towers' // gökdelenler
  | 'lake' // göl
  | 'forest' // orman
  | 'sea' // deniz kıyısı, martı
  | 'tram' // nostaljik tramvay
  | 'archBridge' // taş kemer köprü
  | 'tulips' // lale bahçesi
  | 'houses'; // mahalle evleri

/** Gün batımı + deniz renk takımları. Kartpostallar bunlardan birini kullanır. */
export const PALETTES = [
  { id: 'gold', sky: ['#FFD58A', '#F8A36B'], sun: '#FFF1C9', sea: '#2AA6A0', deep: '#1F4E79', ink: '#1F3B5C', accent: '#E8A93B' },
  { id: 'coral', sky: ['#FFC7A8', '#F07A5F'], sun: '#FFE7C2', sea: '#3BB3B0', deep: '#24507A', ink: '#2A3557', accent: '#F07A5F' },
  { id: 'turq', sky: ['#BFE8E2', '#FFD0A1'], sun: '#FFF4D6', sea: '#1F9A96', deep: '#1B4468', ink: '#173A52', accent: '#1F9A96' },
  { id: 'dusk', sky: ['#F9C1B6', '#9C8CC9'], sun: '#FFE3B5', sea: '#3E7FB0', deep: '#22385F', ink: '#24304F', accent: '#C76F9A' },
] as const;
export type Palette = (typeof PALETTES)[number];

export type District = {
  id: string;
  name: string; // iki dilde aynı
  side: 'europe' | 'asia';
  anchors: [number, number][]; // [lat, lng]
  aliases: string[]; // içindeki bilinen semtler, kullanıcıların yazabileceği adlar
  motif: Motif;
  palette: number; // PALETTES dizini
  /** Kartpostalın küçük yazısı. Simge biliniyorsa onun adı, değilse genel bir selam. */
  line: { tr: string; en: string };
};

const d = (
  id: string,
  name: string,
  side: District['side'],
  anchors: [number, number][],
  motif: Motif,
  palette: number,
  line: [string, string],
  aliases: string[] = [],
): District => ({ id, name, side, anchors, motif, palette, line: { tr: line[0], en: line[1] }, aliases });

export const DISTRICTS: District[] = [
  d('adalar', 'Adalar', 'asia', [[40.858, 29.12], [40.876, 29.093], [40.91, 29.052], [40.866, 29.062]], 'island', 2,
    ['Çam kokulu adalardan selamlar', 'Hello from the pine-scented islands'], ['Büyükada', 'Heybeliada', 'Burgazada', 'Kınalıada', 'Princes’ Islands']),
  d('arnavutkoy', 'Arnavutköy', 'europe', [[41.185, 28.74], [41.262, 28.742], [41.23, 28.65]], 'plane', 1,
    ['İstanbul Havalimanı’nın ilçesinden selamlar', 'Hello from the home of Istanbul Airport']),
  d('atasehir', 'Ataşehir', 'asia', [[40.984, 29.107], [40.99, 29.125]], 'towers', 3,
    ['Finans merkezinin kulelerinden selamlar', 'Hello from the towers of the finance center']),
  d('avcilar', 'Avcılar', 'europe', [[40.979, 28.721], [41.005, 28.71]], 'sea', 0,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore']),
  d('bagcilar', 'Bağcılar', 'europe', [[41.039, 28.856], [41.05, 28.83]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('bahcelievler', 'Bahçelievler', 'europe', [[40.999, 28.862], [41.0, 28.84]], 'houses', 2,
    ['Bahçeli sokaklardan selamlar', 'Hello from the garden streets']),
  d('bakirkoy', 'Bakırköy', 'europe', [[40.978, 28.872], [40.982, 28.85], [40.958, 28.822]], 'sea', 2,
    ['Bakırköy sahilinden selamlar', 'Hello from the Bakırköy seaside'], ['Yeşilköy', 'Ataköy', 'Florya']),
  d('basaksehir', 'Başakşehir', 'europe', [[41.093, 28.802], [41.12, 28.77]], 'tulips', 0,
    ['Lale şehrinin parklarından selamlar', 'Hello from the parks of the tulip city']),
  d('bayrampasa', 'Bayrampaşa', 'europe', [[41.046, 28.9]], 'houses', 3,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('besiktas', 'Beşiktaş', 'europe', [[41.043, 29.005], [41.047, 29.027], [41.077, 29.043], [41.08, 29.01]], 'bridge', 0,
    ['Ortaköy’den, köprünün dibinden selamlar', 'Hello from Ortaköy, under the bridge'], ['Ortaköy', 'Bebek', 'Levent', 'Etiler', 'Dolmabahçe']),
  d('beykoz', 'Beykoz', 'asia', [[41.134, 29.093], [41.083, 29.067], [41.115, 29.09], [41.2, 29.2], [41.12, 29.2]], 'fortress', 2,
    ['Anadolu Hisarı’ndan selamlar', 'Hello from Anadolu Hisarı'], ['Anadolu Hisarı', 'Kanlıca', 'Paşabahçe', 'Riva', 'Polonezköy']),
  d('beylikduzu', 'Beylikdüzü', 'europe', [[40.982, 28.64], [41.0, 28.65]], 'sea', 1,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore']),
  d('beyoglu', 'Beyoğlu', 'europe', [[41.037, 28.977], [41.026, 28.974], [41.032, 28.983], [41.042, 28.962]], 'galata', 1,
    ['Galata Kulesi’nin gölgesinden selamlar', 'Hello from the shadow of Galata Tower'], ['Galata', 'Karaköy', 'Cihangir', 'Taksim', 'İstiklal', 'Şişhane', 'Kasımpaşa', 'Galata Tower']),
  d('buyukcekmece', 'Büyükçekmece', 'europe', [[41.021, 28.585], [41.05, 28.53]], 'archBridge', 0,
    ['Mimar Sinan’ın taş köprüsünden selamlar', 'Hello from Mimar Sinan’s stone bridge']),
  d('catalca', 'Çatalca', 'europe', [[41.143, 28.461], [41.25, 28.4], [41.1, 28.35]], 'forest', 2,
    ['Orman yollarından selamlar', 'Hello from the forest roads']),
  d('cekmekoy', 'Çekmeköy', 'asia', [[41.033, 29.177], [41.07, 29.22]], 'forest', 3,
    ['Yeşil tepelerden selamlar', 'Hello from the green hills']),
  d('esenler', 'Esenler', 'europe', [[41.043, 28.876]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('esenyurt', 'Esenyurt', 'europe', [[41.034, 28.68], [41.06, 28.67]], 'houses', 3,
    ['Kalabalık sokaklardan selamlar', 'Hello from the busy streets']),
  d('eyupsultan', 'Eyüpsultan', 'europe', [[41.048, 28.934], [41.16, 28.92], [41.18, 28.88], [41.1, 28.92]], 'cablecar', 1,
    ['Pierre Loti teleferiğinden selamlar', 'Hello from the Pierre Loti cable car'], ['Eyüp', 'Pierre Loti', 'Göktürk', 'Kemerburgaz']),
  d('fatih', 'Fatih', 'europe', [[41.015, 28.95], [41.006, 28.977], [41.029, 28.949], [41.017, 28.97], [41.0, 28.93]], 'aqueduct', 0,
    ['Bozdoğan Kemeri’nin altından selamlar', 'Hello from under the Valens Aqueduct'], ['Sultanahmet', 'Eminönü', 'Balat', 'Fener', 'Aksaray', 'Ayasofya', 'Hagia Sophia', 'Kumkapı']),
  d('gaziosmanpasa', 'Gaziosmanpaşa', 'europe', [[41.063, 28.912]], 'houses', 2,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('gungoren', 'Güngören', 'europe', [[41.023, 28.873]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('kadikoy', 'Kadıköy', 'asia', [[40.99, 29.028], [40.983, 29.026], [40.975, 29.045], [40.965, 29.07], [40.958, 29.09]], 'ferry', 2,
    ['Kadıköy vapurundan selamlar', 'Hello from the Kadıköy ferry'], ['Moda', 'Ziverbey', 'Fenerbahçe', 'Caddebostan', 'Bostancı', 'Kalamış', 'Yeldeğirmeni']),
  d('kagithane', 'Kağıthane', 'europe', [[41.08, 28.973], [41.1, 28.97]], 'houses', 3,
    ['Dere boyundan selamlar', 'Hello from along the creek']),
  d('kartal', 'Kartal', 'asia', [[40.906, 29.19], [40.92, 29.22]], 'sea', 3,
    ['Kartal sahilinden selamlar', 'Hello from the Kartal seaside']),
  d('kucukcekmece', 'Küçükçekmece', 'europe', [[41.0, 28.78], [41.02, 28.76], [41.04, 28.79]], 'lake', 2,
    ['Küçükçekmece Gölü kıyısından selamlar', 'Hello from the shore of Lake Küçükçekmece']),
  d('maltepe', 'Maltepe', 'asia', [[40.935, 29.13], [40.95, 29.15]], 'sea', 1,
    ['Maltepe sahilinden selamlar', 'Hello from the Maltepe seaside']),
  d('pendik', 'Pendik', 'asia', [[40.877, 29.235], [40.9, 29.3], [40.93, 29.28]], 'plane', 2,
    ['Sabiha Gökçen’in ilçesinden selamlar', 'Hello from the home of Sabiha Gökçen Airport']),
  d('sancaktepe', 'Sancaktepe', 'asia', [[40.99, 29.23], [41.01, 29.25]], 'forest', 0,
    ['Yeşil tepelerden selamlar', 'Hello from the green hills']),
  d('sariyer', 'Sarıyer', 'europe', [[41.167, 29.05], [41.085, 29.056], [41.135, 29.055], [41.11, 29.02], [41.24, 29.03], [41.2, 28.98]], 'fortress', 0,
    ['Rumeli Hisarı’ndan selamlar', 'Hello from Rumeli Hisarı'], ['Rumeli Hisarı', 'Emirgan', 'Tarabya', 'Yeniköy', 'Kilyos', 'Maslak', 'İstinye']),
  d('silivri', 'Silivri', 'europe', [[41.074, 28.247], [41.1, 28.1], [41.15, 28.2]], 'sea', 2,
    ['Marmara’nın batı kıyısından selamlar', 'Hello from the western Marmara shore']),
  d('sultanbeyli', 'Sultanbeyli', 'asia', [[40.965, 29.262]], 'houses', 1,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('sultangazi', 'Sultangazi', 'europe', [[41.107, 28.868]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('sile', 'Şile', 'asia', [[41.176, 29.612], [41.12, 29.45], [41.08, 29.6]], 'lighthouse', 2,
    ['Şile Feneri’nden selamlar', 'Hello from the Şile Lighthouse']),
  d('sisli', 'Şişli', 'europe', [[41.06, 28.987], [41.068, 28.995], [41.05, 28.99]], 'towers', 1,
    ['Şehrin kulelerinden selamlar', 'Hello from the city towers'], ['Mecidiyeköy', 'Nişantaşı', 'Pangaltı', 'Bomonti']),
  d('tuzla', 'Tuzla', 'asia', [[40.816, 29.3], [40.85, 29.33], [40.87, 29.38]], 'shipyard', 3,
    ['Tersaneler kıyısından selamlar', 'Hello from the shipyard shore']),
  d('umraniye', 'Ümraniye', 'asia', [[41.016, 29.124], [41.04, 29.11]], 'houses', 0,
    ['Mahalle sokaklarından selamlar', 'Hello from the neighborhood streets']),
  d('uskudar', 'Üsküdar', 'asia', [[41.023, 29.015], [41.05, 29.05], [41.02, 29.045], [41.035, 29.03]], 'maiden', 1,
    ['Kız Kulesi’ne bakan sahilden selamlar', 'Hello from the shore facing the Maiden’s Tower'], ['Kız Kulesi', 'Maiden’s Tower', 'Çengelköy', 'Kuzguncuk', 'Beylerbeyi', 'Altunizade']),
  d('zeytinburnu', 'Zeytinburnu', 'europe', [[40.994, 28.904], [41.005, 28.91]], 'sea', 3,
    ['Marmara kıyısından selamlar', 'Hello from the Marmara shore']),
];

/** Özel kartpostallar: ilçeye bağlı değil, oyuncu seviyesiyle açılır. */
export const SPECIAL_POSTCARDS = [
  { id: 'bosphorusSunset', motif: 'bridge' as Motif, palette: 3 },
  { id: 'tramRide', motif: 'tram' as Motif, palette: 1 },
  { id: 'ferryNight', motif: 'ferry' as Motif, palette: 3 },
  { id: 'allIstanbul', motif: 'galata' as Motif, palette: 0 },
] as const;
export type SpecialPostcardId = (typeof SPECIAL_POSTCARDS)[number]['id'];

export function districtById(id: string): District | undefined {
  return DISTRICTS.find((x) => x.id === id);
}
