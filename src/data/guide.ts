// Keşfet rehberi: semt kartları ve yürüyüş rotaları. Tamamen statik (harici API ya da anahtar yok).
// Bilgiler genel ve kolay doğrulanabilir olanlardan seçildi; emin olunmayan ayrıntı (saat, ücret, adres) yazılmadı.
// Koordinatlar yaklaşıktır; rota çizgisi duraklar arasında kuş uçuşudur, yol sokakları izler.

import { distanceMeters, type LatLng } from '../lib/geo';

type L10n = { tr: string; en: string };

export type Hood = {
  id: string; // pasaport durağıyla aynı kimlik (src/lib/passport.ts)
  name: string;
  side: 'europe' | 'asia';
  hue: string; // kartın kartpostal tonu
  tagline: L10n;
  story: L10n;
  tips: L10n[];
  transport: L10n;
};

/** Rota temaları: Keşfet'te filtre çipleri bunlardan oluşur. */
export const ROUTE_THEMES = ['history', 'cats', 'food', 'sunset', 'bosphorus', 'photo'] as const;
export type RouteTheme = (typeof ROUTE_THEMES)[number];
/** Zorluk: kolay = düz ve kısa; orta = yokuş ya da uzun; zor = dik ve uzun. */
export type RouteLevel = 'easy' | 'moderate' | 'hard';

/** by: 'ferry' → bu durağa önceki duraktan vapurla gelinir (yürüyüş mesafesine sayılmaz). */
export type RouteStop = { name: string; lat: number; lng: number; note: L10n; by?: 'ferry' };

export type WalkRoute = {
  id: string;
  /** Rehberdeki semt (Hood.id); semt rehberi dışındaki rotalarda boş, yerine area yazılır. */
  hood?: string;
  area?: string;
  hue?: string; // semti olmayan rotalarda kart tonu
  themes: RouteTheme[];
  level: RouteLevel;
  title: L10n;
  summary: L10n;
  stops: RouteStop[];
};

export const HOODS: Hood[] = [
  {
    id: 'sultanahmet',
    name: 'Sultanahmet',
    side: 'europe',
    hue: '#1F4E9C',
    tagline: { tr: 'Tarihî yarımadanın kalbi', en: 'Heart of the historic peninsula' },
    story: {
      tr: 'Bizans’ın Hipodromu, yer altındaki Yerebatan Sarnıcı ve kedisi Gli’yle ünlü Ayasofya aynı meydanın çevresinde. Bin beş yüz yıllık bir şehir tek bir yürüyüşe sığar.',
      en: 'The Byzantine Hippodrome, the underground Basilica Cistern and Hagia Sophia, famous for its cat Gli, all stand around one square. Fifteen centuries of the city fit into a single walk.',
    },
    tips: [
      { tr: 'Tramvay hattı kalabalıktır; kediler ara sokaklarda daha sakin.', en: 'The tram line gets crowded; cats are calmer in the side streets.' },
      { tr: 'Sabah erken saatler hem serin hem sakin.', en: 'Early mornings are cooler and much calmer.' },
    ],
    transport: { tr: 'T1 tramvayı, Sultanahmet durağı.', en: 'T1 tram, Sultanahmet stop.' },
  },
  {
    id: 'galata',
    name: 'Galata',
    side: 'europe',
    hue: '#8E2340',
    tagline: { tr: 'Ceneviz kulesi ve dik yokuşlar', en: 'A Genoese tower and steep lanes' },
    story: {
      tr: 'Galata Kulesi 1348’de Cenevizliler tarafından yapıldı. Çevresindeki dar sokaklar, merdivenler ve müzik dükkânları şehrin en çok yürünen köşelerinden.',
      en: 'Galata Tower was built by the Genoese in 1348. The narrow lanes, stairways and music shops around it are some of the most walked corners of the city.',
    },
    tips: [
      { tr: 'Kule kuyruğu öğleden sonra uzar; manzara için erken git.', en: 'The tower queue grows in the afternoon; go early for the view.' },
      { tr: 'Yokuşlar dik ve taşlı: rahat ayakkabı giy.', en: 'The lanes are steep and cobbled: wear comfortable shoes.' },
    ],
    transport: { tr: 'M2 Şişhane, T1 Karaköy ya da tarihî Tünel füniküleri.', en: 'M2 Şişhane, T1 Karaköy or the historic Tünel funicular.' },
  },
  {
    id: 'karakoy',
    name: 'Karaköy',
    side: 'europe',
    hue: '#0E6F86',
    tagline: { tr: 'Eski liman, vapur ve kahve', en: 'Old port, ferries and coffee' },
    story: {
      tr: 'Osmanlı’nın ticaret ve bankacılık merkeziydi; Bankalar Caddesi’nin taş binaları hâlâ ayakta. Bugün iskele, galeriler ve kafeler bir arada.',
      en: 'Once the Ottoman hub of trade and banking; the stone buildings of Bankalar Caddesi still stand. Today the pier, galleries and cafés sit side by side.',
    },
    tips: [
      { tr: '19. yüzyıldan kalma Kamondo Merdivenleri Galata’ya kestirme bir çıkış.', en: 'The 19th-century Camondo Stairs are a shortcut up to Galata.' },
      { tr: 'Karşıya geçmek için vapur, şehrin en güzel ve en ucuz turu.', en: 'Crossing by ferry is the city’s nicest and cheapest tour.' },
    ],
    transport: { tr: 'T1 Karaköy; Kadıköy ve Üsküdar vapurları.', en: 'T1 Karaköy; ferries to Kadıköy and Üsküdar.' },
  },
  {
    id: 'cihangir',
    name: 'Cihangir',
    side: 'europe',
    hue: '#2B5C8A',
    tagline: { tr: 'Kedilerin başkenti sayılan mahalle', en: 'Often called the capital of cats' },
    story: {
      tr: 'Boğaz’a bakan yamaçtaki bu mahalle kafeleri, antikacıları ve kedilere gösterdiği özenle bilinir. Kapı önlerindeki su kapları sıradan bir manzaradır.',
      en: 'This hillside neighbourhood overlooking the Bosphorus is known for its cafés, antique shops and the care it gives its cats. Water bowls on doorsteps are an everyday sight.',
    },
    tips: [
      { tr: 'Merdivenli sokaklardan aşağı bakınca Boğaz görünür.', en: 'Look down the stepped streets for glimpses of the Bosphorus.' },
      { tr: 'Çukurcuma’nın antikacı sokakları hemen aşağıda.', en: 'The antique streets of Çukurcuma are just below.' },
    ],
    transport: { tr: 'M2 Taksim’den yürüyerek ya da T1 Fındıklı’dan yokuş yukarı.', en: 'Walk from M2 Taksim, or uphill from T1 Fındıklı.' },
  },
  {
    id: 'balat',
    name: 'Balat',
    side: 'europe',
    hue: '#6E2A5C',
    tagline: { tr: 'Haliç kıyısında renkli evler', en: 'Colourful houses on the Golden Horn' },
    story: {
      tr: 'Rum, Yahudi ve Ermeni toplulukların yüzyıllarca birlikte yaşadığı Fener ve Balat; kiliseleri, sinagogları ve rengârenk cumbalı evleriyle Haliç’in en fotojenik köşesi.',
      en: 'Fener and Balat, where Greek, Jewish and Armenian communities lived together for centuries, are the most photogenic corner of the Golden Horn, with churches, synagogues and colourful bay-windowed houses.',
    },
    tips: [
      { tr: 'Evlerin önünde fotoğraf çekerken sakinlerin mahremiyetine dikkat et.', en: 'Respect residents’ privacy when photographing the houses.' },
      { tr: 'Kırmızı tuğlalı Fener Rum Lisesi tepeden mahalleye bakar.', en: 'The red-brick Phanar Greek School looks down over the area.' },
    ],
    transport: { tr: 'Haliç sahil yolundaki otobüsler ya da Haliç vapuru (Fener, Balat iskeleleri).', en: 'Buses along the Golden Horn shore, or the Golden Horn ferry (Fener, Balat piers).' },
  },
  {
    id: 'kadikoy',
    name: 'Kadıköy',
    side: 'asia',
    hue: '#155E75',
    tagline: { tr: 'Anadolu yakasının çarşısı', en: 'The market of the Asian side' },
    story: {
      tr: 'Antik Khalkedon, Byzantion’dan bile önce kuruldu. Bugün balıkçıları, şarküteriler ve sokak kedileriyle dolu çarşısı şehrin en canlı yerlerinden. Ünlü kedi Tombili’nin heykeli de burada.',
      en: 'Ancient Chalcedon was founded even before Byzantion. Today its market streets, full of fishmongers, delis and street cats, are among the liveliest in the city. The statue of Tombili the cat is here too.',
    },
    tips: [
      { tr: 'Çarşı sokaklarında meze ve turşu tadımı yap.', en: 'Taste meze and pickles in the market streets.' },
      { tr: 'Vapurla gel: Avrupa yakasından manzara yolculuğun parçası.', en: 'Arrive by ferry: the view from the European side is part of the trip.' },
    ],
    transport: { tr: 'Eminönü, Karaköy ve Beşiktaş’tan vapur; M4 metrosu.', en: 'Ferries from Eminönü, Karaköy and Beşiktaş; M4 metro.' },
  },
  {
    id: 'moda',
    name: 'Moda',
    side: 'asia',
    hue: '#3B3F8C',
    tagline: { tr: 'Gün batımı sahili', en: 'The sunset shore' },
    story: {
      tr: 'Kadıköy’ün denize uzanan burnu. Sahil parkından akşamüstü tarihî yarımadanın siluetinin ardında güneşin batışı izlenir.',
      en: 'Kadıköy’s headland reaching into the sea. From the seaside park you watch the sun set behind the skyline of the historic peninsula.',
    },
    tips: [
      { tr: 'Gün batımından yarım saat önce sahile in.', en: 'Head to the shore half an hour before sunset.' },
      { tr: 'Nostaljik tramvay Kadıköy ile Moda arasında tur atar.', en: 'The nostalgic tram loops between Kadıköy and Moda.' },
    ],
    transport: { tr: 'Kadıköy iskelesinden yürüyerek ya da T3 nostaljik tramvay.', en: 'Walk from Kadıköy pier, or the T3 nostalgic tram.' },
  },
  {
    id: 'uskudar',
    name: 'Üsküdar',
    side: 'asia',
    hue: '#1E3A8A',
    tagline: { tr: 'Kız Kulesi’ne bakan kıyı', en: 'The shore facing the Maiden’s Tower' },
    story: {
      tr: 'Vapurların ve Marmaray’ın buluştuğu iskeleden sahil boyunca yürünür. Salacak sahili Kız Kulesi ve Avrupa yakasının en güzel manzarasını sunar.',
      en: 'From the pier where ferries and Marmaray meet, you can walk along the shore. The Salacak shore offers the best view of the Maiden’s Tower and the European side.',
    },
    tips: [
      { tr: 'Sahildeki minderlerde çay içip gün batımını bekle.', en: 'Have tea on the seaside cushions and wait for the sunset.' },
      { tr: 'Kuzguncuk’a sahil boyunca yürüyebilirsin.', en: 'You can walk along the shore to Kuzguncuk.' },
    ],
    transport: { tr: 'Marmaray, M5 metrosu ve vapurlar.', en: 'Marmaray, M5 metro and ferries.' },
  },
  {
    id: 'ortakoy',
    name: 'Ortaköy',
    side: 'europe',
    hue: '#0F5E7A',
    tagline: { tr: 'Köprünün altındaki meydan', en: 'The square under the bridge' },
    story: {
      tr: 'Ortaköy meydanı Boğaz Köprüsü’nün hemen dibinde suya uzanır. Meydan, kumpir ve waffle tezgâhlarıyla akşamları kalabalıktır.',
      en: 'Ortaköy square reaches into the water right below the Bosphorus Bridge. It is busy in the evening with kumpir and waffle stalls.',
    },
    tips: [
      { tr: 'Hafta içi sabahları meydan çok daha sakin.', en: 'Weekday mornings are much quieter on the square.' },
      { tr: 'Beşiktaş’tan sahil boyunca yürümek keyifli.', en: 'Walking along the shore from Beşiktaş is a pleasure.' },
    ],
    transport: { tr: 'Beşiktaş ve Kabataş’tan sahil yolundaki otobüsler.', en: 'Buses along the coast road from Beşiktaş and Kabataş.' },
  },
];

export const ROUTES: WalkRoute[] = [
  {
    id: 'galata-stairs',
    hood: 'galata',
    themes: ['cats', 'photo'],
    level: 'moderate',
    title: { tr: 'Galata yokuşları ve merdivenleri', en: 'Galata lanes and stairways' },
    summary: { tr: 'Kuleden limana inen, kafe sandalyelerinde uyuyan kedilerle dolu kısa bir iniş.', en: 'A short descent from the tower to the port, past cats napping on café chairs.' },
    stops: [
      { name: 'Şişhane', lat: 41.0277, lng: 28.9738, note: { tr: 'M2 metro çıkışı; yokuş aşağı başla.', en: 'M2 metro exit; start downhill.' } },
      { name: 'Galip Dede Caddesi', lat: 41.0268, lng: 28.9741, note: { tr: 'Müzik aleti dükkânlarının sokağı.', en: 'The street of musical instrument shops.' } },
      { name: 'Galata Kulesi', lat: 41.0256, lng: 28.9741, note: { tr: '1348’den beri şehrin gözcüsü.', en: 'The city’s lookout since 1348.' } },
      { name: 'Kamondo Merdivenleri', lat: 41.0237, lng: 28.9745, note: { tr: 'Kıvrımlı taş merdivenler; kedilerin sevdiği basamaklar.', en: 'Curving stone steps, a favourite of cats.' } },
      { name: 'Karaköy İskelesi', lat: 41.0221, lng: 28.9768, note: { tr: 'Yolculuğu vapurla karşıya geçerek bitir.', en: 'End by taking the ferry across.' } },
    ],
  },
  {
    id: 'peninsula',
    hood: 'sultanahmet',
    themes: ['history', 'cats'],
    level: 'easy',
    title: { tr: 'Tarihî yarımada turu', en: 'Historic peninsula loop' },
    summary: { tr: 'Hipodromdan Gülhane’ye; Ayasofya’nın kedisi Gli’nin izinde.', en: 'From the Hippodrome to Gülhane, in the footsteps of Gli, the cat of Hagia Sophia.' },
    stops: [
      { name: 'Hipodrom', lat: 41.0063, lng: 28.9752, note: { tr: 'Dikilitaş ve Yılanlı Sütun buradadır.', en: 'Home of the Obelisk and the Serpent Column.' } },
      { name: 'Ayasofya', lat: 41.0086, lng: 28.9802, note: { tr: 'Kedi Gli yıllarca burada ziyaretçileri karşıladı.', en: 'Gli the cat greeted visitors here for years.' } },
      { name: 'Yerebatan Sarnıcı', lat: 41.0084, lng: 28.9779, note: { tr: 'Bizans döneminden kalma yer altı sarnıcı.', en: 'An underground Byzantine cistern.' } },
      { name: 'Gülhane Parkı', lat: 41.0129, lng: 28.9812, note: { tr: 'Gölgeli yollarda dinlen; kediler banklarda.', en: 'Rest on shady paths; cats on the benches.' } },
    ],
  },
  {
    id: 'cihangir-cukurcuma',
    hood: 'cihangir',
    themes: ['cats'],
    level: 'moderate',
    title: { tr: 'Cihangir ve Çukurcuma', en: 'Cihangir and Çukurcuma' },
    summary: { tr: 'Kedilere en çok özen gösterilen sokaklarda, antikacılarla dolu bir yürüyüş.', en: 'A walk through the streets that care most for their cats, full of antique shops.' },
    stops: [
      { name: 'Taksim Meydanı', lat: 41.0369, lng: 28.985, note: { tr: 'M2 metro; buradan Sıraselviler’e in.', en: 'M2 metro; head down Sıraselviler.' } },
      { name: 'Cihangir Parkı', lat: 41.0318, lng: 28.9829, note: { tr: 'Mahallenin buluşma noktası.', en: 'The neighbourhood meeting point.' } },
      { name: 'Çukurcuma', lat: 41.0294, lng: 28.9785, note: { tr: 'Antikacı ve eskici sokakları.', en: 'Streets of antique and vintage shops.' } },
    ],
  },
  {
    id: 'fener-balat',
    hood: 'balat',
    themes: ['photo', 'cats'],
    level: 'moderate',
    title: { tr: 'Fener ve Balat’ın renkli sokakları', en: 'The colourful streets of Fener and Balat' },
    summary: { tr: 'Haliç kıyısından yokuşlara: cumbalı evler, merdivenler, güneşlenen kediler.', en: 'From the Golden Horn up the hills: bay-windowed houses, steps and sunbathing cats.' },
    stops: [
      { name: 'Fener sahili', lat: 41.0289, lng: 28.9524, note: { tr: 'Haliç kıyısında başla.', en: 'Start on the Golden Horn shore.' } },
      { name: 'Fener Rum Lisesi', lat: 41.0295, lng: 28.9506, note: { tr: 'Kırmızı tuğlalı okul; tepeden bak.', en: 'The red-brick school; look out from the hill.' } },
      { name: 'Kiremit Caddesi', lat: 41.0306, lng: 28.9473, note: { tr: 'Renkli evlerin en çok fotoğraflandığı sokak.', en: 'The most photographed street of colourful houses.' } },
      { name: 'Balat çarşısı', lat: 41.0322, lng: 28.9487, note: { tr: 'Eski dükkânlar ve kahveler.', en: 'Old shops and coffee houses.' } },
    ],
  },
  {
    id: 'kadikoy-moda',
    hood: 'kadikoy',
    themes: ['food', 'cats', 'sunset'],
    level: 'easy',
    title: { tr: 'Kadıköy çarşısından Moda sahiline', en: 'From Kadıköy market to the Moda shore' },
    summary: { tr: 'Vapurdan in, çarşıda kedilerle tanış, gün batımını Moda’da yakala.', en: 'Step off the ferry, meet the market cats, catch the sunset in Moda.' },
    stops: [
      { name: 'Kadıköy İskelesi', lat: 40.992, lng: 29.0232, note: { tr: 'Vapurdan inince karşı caddeye geç.', en: 'Cross the road from the ferry.' } },
      { name: 'Kadıköy Çarşısı', lat: 40.9897, lng: 29.0255, note: { tr: 'Balıkçılar ve şarküterilerin kedileri.', en: 'The cats of the fishmongers and delis.' } },
      { name: 'Moda Caddesi', lat: 40.9858, lng: 29.0262, note: { tr: 'Kafeler ve küçük dükkânlar.', en: 'Cafés and small shops.' } },
      { name: 'Moda Sahili', lat: 40.9805, lng: 29.0247, note: { tr: 'Gün batımı ve tarihî yarımada manzarası.', en: 'Sunset with a view of the historic peninsula.' } },
    ],
  },
  {
    id: 'uskudar-shore',
    hood: 'uskudar',
    themes: ['sunset', 'bosphorus'],
    level: 'easy',
    title: { tr: 'Üsküdar sahili ve Kız Kulesi', en: 'Üsküdar shore and the Maiden’s Tower' },
    summary: { tr: 'İskeleden Salacak’a sahil boyunca; çay, martılar ve sahil kedileri.', en: 'From the pier to Salacak along the shore: tea, gulls and seaside cats.' },
    stops: [
      { name: 'Üsküdar İskelesi', lat: 41.0268, lng: 29.0146, note: { tr: 'Marmaray ve vapurların buluştuğu yer.', en: 'Where Marmaray and the ferries meet.' } },
      { name: 'Üsküdar sahil yolu', lat: 41.0239, lng: 29.0118, note: { tr: 'Martılı kıyı; banklarda güneşlenen kediler.', en: 'A shore full of gulls; cats sunbathing on the benches.' } },
      { name: 'Salacak', lat: 41.0196, lng: 29.0078, note: { tr: 'Kız Kulesi karşısında çay molası.', en: 'Tea break facing the Maiden’s Tower.' } },
    ],
  },
  {
    id: 'besiktas-ortakoy',
    hood: 'ortakoy',
    themes: ['bosphorus'],
    level: 'easy',
    title: { tr: 'Beşiktaş’tan Ortaköy’e Boğaz yürüyüşü', en: 'Bosphorus walk from Beşiktaş to Ortaköy' },
    summary: { tr: 'Sahil boyunca köprünün altındaki meydana.', en: 'Along the shore to the square below the bridge.' },
    stops: [
      { name: 'Beşiktaş İskelesi', lat: 41.0418, lng: 29.0063, note: { tr: 'Sahil yolunu kuzeye doğru izle.', en: 'Follow the coast road north.' } },
      { name: 'Çırağan', lat: 41.0435, lng: 29.0155, note: { tr: 'Saray duvarları boyunca yürü.', en: 'Walk along the palace walls.' } },
      { name: 'Ortaköy Meydanı', lat: 41.0476, lng: 29.0262, note: { tr: 'Kumpir sırasını izleyen kediler.', en: 'Cats watching the kumpir queue.' } },
    ],
  },
  {
    id: 'bazaars',
    hood: 'sultanahmet',
    themes: ['food', 'history'],
    level: 'moderate',
    title: { tr: 'Kapalıçarşı’dan Mısır Çarşısı’na', en: 'From the Grand Bazaar to the Spice Bazaar' },
    summary: { tr: 'Çarşılar, Sinan’ın camisi ve baharat kokulu sokaklardan Haliç kıyısına inen bir yürüyüş.', en: 'Bazaars, Sinan’s great mosque and spice-scented lanes, sloping down to the Golden Horn.' },
    stops: [
      { name: 'Çemberlitaş', lat: 41.0086, lng: 28.9716, note: { tr: '4. yüzyıldan kalma Konstantin Sütunu.', en: 'The 4th-century Column of Constantine.' } },
      { name: 'Kapalıçarşı', lat: 41.0105, lng: 28.9695, note: { tr: 'Yüzlerce dükkânlık üstü kapalı labirent; Nuruosmaniye kapısından gir.', en: 'A covered maze of hundreds of shops; enter by the Nuruosmaniye gate.' } },
      { name: 'Süleymaniye Camii', lat: 41.0162, lng: 28.9639, note: { tr: 'Mimar Sinan’ın 16. yüzyıl başyapıtı; avlusundan Haliç görünür.', en: 'Architect Sinan’s 16th-century masterpiece; the Golden Horn from its terrace.' } },
      { name: 'Rüstem Paşa Camii', lat: 41.0176, lng: 28.969, note: { tr: 'İznik çinileriyle ünlü küçük cami; çarşının içinde, merdivenle çıkılır.', en: 'A small mosque famous for its İznik tiles, up a stair inside the market streets.' } },
      { name: 'Mısır Çarşısı', lat: 41.0165, lng: 28.9707, note: { tr: '17. yüzyıldan kalma çarşı: baharat, lokum, kuru meyve.', en: 'A 17th-century market: spices, Turkish delight, dried fruit.' } },
      { name: 'Eminönü İskelesi', lat: 41.0176, lng: 28.9738, note: { tr: 'Balık-ekmek tekneleri ve vapurlarla bitir.', en: 'Finish with the fish-sandwich boats and the ferries.' } },
    ],
  },
  {
    id: 'topkapi-sirkeci',
    hood: 'sultanahmet',
    themes: ['history'],
    level: 'easy',
    title: { tr: 'Saray kapısından Sirkeci Garı’na', en: 'From the palace gate to Sirkeci Station' },
    summary: { tr: 'Topkapı Sarayı’nın dış avlusu, müzeler ve parktan Doğu Ekspresi’nin garına.', en: 'Through Topkapı Palace’s outer court, the museums and the park to the Orient Express station.' },
    stops: [
      { name: 'Ayasofya', lat: 41.0086, lng: 28.9802, note: { tr: '6. yüzyıldan beri şehrin simgesi.', en: 'The city’s landmark since the 6th century.' } },
      { name: 'Bab-ı Hümayun', lat: 41.0093, lng: 28.9815, note: { tr: 'Topkapı Sarayı’nın dış kapısı; ilk avlu herkese açık bir bahçedir.', en: 'Topkapı Palace’s outer gate; the first court is an open garden.' } },
      { name: 'İstanbul Arkeoloji Müzeleri', lat: 41.0117, lng: 28.981, note: { tr: 'İskender Lahdi’nin sergilendiği müze.', en: 'Home of the Alexander Sarcophagus.' } },
      { name: 'Gülhane Parkı', lat: 41.0135, lng: 28.981, note: { tr: 'Eski saray bahçesi; gölgede dinlen.', en: 'The old palace garden; rest in the shade.' } },
      { name: 'Sirkeci Garı', lat: 41.015, lng: 28.9765, note: { tr: '1890’da açılan gar; Doğu Ekspresi’nin son durağıydı.', en: 'Opened in 1890; the last stop of the Orient Express.' } },
    ],
  },
  {
    id: 'sultanahmet-quiet',
    hood: 'sultanahmet',
    themes: ['cats', 'history'],
    level: 'easy',
    title: { tr: 'Sultanahmet’in sakin arka sokakları', en: 'The quiet back streets of Sultanahmet' },
    summary: { tr: 'Kalabalıktan birkaç adım uzakta: arasta, ahşap evler ve küçük bir Bizans kilisesi.', en: 'A few steps from the crowds: an old arcade, wooden houses and a small Byzantine church.' },
    stops: [
      { name: 'Sultanahmet Camii', lat: 41.0054, lng: 28.9768, note: { tr: '17. yüzyıl; içindeki çiniler yüzünden Mavi Cami de denir.', en: '17th century; called the Blue Mosque for its tiles.' } },
      { name: 'Arasta Çarşısı', lat: 41.0045, lng: 28.9778, note: { tr: 'Caminin arkasındaki uzun, sakin çarşı.', en: 'The long, quiet arcade behind the mosque.' } },
      { name: 'Küçük Ayasofya', lat: 41.0027, lng: 28.9727, note: { tr: '6. yüzyıldan kalma Sergios ve Bakhos Kilisesi; sakin avlusunda mola ver.', en: 'The 6th-century Church of Sergius and Bacchus; pause in its calm courtyard.' } },
    ],
  },
  {
    id: 'karakoy-shore',
    hood: 'karakoy',
    themes: ['bosphorus', 'photo'],
    level: 'easy',
    title: { tr: 'Karaköy’den Fındıklı’ya kıyı yürüyüşü', en: 'Shore walk from Karaköy to Fındıklı' },
    summary: { tr: 'Bankalar Caddesi’nin taş binalarından yenilenen limana ve Boğaz kıyısına.', en: 'From the stone banks of Bankalar Caddesi to the renewed port and the Bosphorus shore.' },
    stops: [
      { name: 'Bankalar Caddesi', lat: 41.0243, lng: 28.9745, note: { tr: 'Eski Osmanlı Bankası binası bugün SALT Galata.', en: 'The old Ottoman Bank building is now SALT Galata.' } },
      { name: 'Karaköy İskelesi', lat: 41.0221, lng: 28.9768, note: { tr: 'Martılar ve vapur trafiği.', en: 'Gulls and ferry traffic.' } },
      { name: 'Kılıç Ali Paşa Camii', lat: 41.0268, lng: 28.981, note: { tr: 'Mimar Sinan’ın Tophane’deki camisi (16. yüzyıl).', en: 'Sinan’s 16th-century mosque in Tophane.' } },
      { name: 'İstanbul Modern', lat: 41.0262, lng: 28.983, note: { tr: 'Kıyıdaki modern sanat müzesi.', en: 'The modern art museum on the waterfront.' } },
      { name: 'Fındıklı', lat: 41.031, lng: 28.989, note: { tr: 'Kıyıdaki tarihî binada Mimar Sinan Güzel Sanatlar Üniversitesi.', en: 'Mimar Sinan Fine Arts University in its historic seaside building.' } },
    ],
  },
  {
    id: 'istiklal',
    hood: 'galata',
    themes: ['history', 'photo'],
    level: 'easy',
    title: { tr: 'Taksim’den Tünel’e İstiklal Caddesi', en: 'İstiklal Avenue from Taksim to Tünel' },
    summary: { tr: 'Nostaljik tramvayın raylarını izleyerek pasajlar, kiliseler ve eski okullar arasında.', en: 'Follow the nostalgic tram tracks past arcades, churches and old schools.' },
    stops: [
      { name: 'Taksim Meydanı', lat: 41.0369, lng: 28.985, note: { tr: 'Cumhuriyet Anıtı (1928).', en: 'The Republic Monument (1928).' } },
      { name: 'Çiçek Pasajı', lat: 41.0344, lng: 28.9784, note: { tr: '19. yüzyıldan kalma camlı pasaj.', en: 'A 19th-century glass-roofed arcade.' } },
      { name: 'Galatasaray Lisesi', lat: 41.0338, lng: 28.9776, note: { tr: 'Kökü 1481’e uzanan okul.', en: 'A school with roots going back to 1481.' } },
      { name: 'Sent Antuan Kilisesi', lat: 41.0322, lng: 28.9763, note: { tr: 'Şehrin en büyük Katolik kilisesi.', en: 'The largest Catholic church in the city.' } },
      { name: 'Tünel Meydanı', lat: 41.0285, lng: 28.9739, note: { tr: '1875’ten beri çalışan Tünel füniküleri burada.', en: 'The Tünel funicular, running since 1875.' } },
    ],
  },
  {
    id: 'kadikoy-murals',
    hood: 'kadikoy',
    themes: ['photo', 'food'],
    level: 'easy',
    title: { tr: 'Haydarpaşa’dan Bahariye’ye', en: 'From Haydarpaşa to Bahariye' },
    summary: { tr: 'Denize bakan gar, duvar resimli sokaklar ve Kadıköy’ün meşhur boğası.', en: 'A station facing the sea, mural-covered streets and Kadıköy’s famous bull.' },
    stops: [
      { name: 'Haydarpaşa Garı', lat: 40.9969, lng: 29.0193, note: { tr: '20. yüzyıl başından kalma, denize bakan gar binası.', en: 'An early 20th-century station building facing the sea.' } },
      { name: 'Yeldeğirmeni', lat: 40.9945, lng: 29.0275, note: { tr: 'Büyük duvar resimleriyle bilinen eski mahalle.', en: 'An old quarter known for its giant murals.' } },
      { name: 'Altıyol Boğa Heykeli', lat: 40.9905, lng: 29.029, note: { tr: 'Kadıköy’ün buluşma noktası.', en: 'Kadıköy’s favourite meeting point.' } },
      { name: 'Süreyya Operası', lat: 40.9873, lng: 29.0313, note: { tr: 'Bahariye Caddesi’ndeki 1927 tarihli sahne binası.', en: 'The 1927 theatre on Bahariye Avenue.' } },
    ],
  },
  {
    id: 'moda-kalamis',
    hood: 'moda',
    themes: ['sunset', 'cats'],
    level: 'easy',
    title: { tr: 'Moda Burnu’ndan Kalamış’a gün batımı', en: 'Sunset from Moda Point to Kalamış' },
    summary: { tr: 'Burunda güneşi uğurla, sonra parklar boyunca koya yürü.', en: 'See the sun off at the point, then stroll through the parks to the bay.' },
    stops: [
      { name: 'Moda İskelesi', lat: 40.9821, lng: 29.0231, note: { tr: 'Küçük tarihî iskele.', en: 'The small historic pier.' } },
      { name: 'Moda Burnu', lat: 40.978, lng: 29.026, note: { tr: 'Tarihî yarımadanın ardında gün batımı.', en: 'Sunset behind the historic peninsula.' } },
      { name: 'Yoğurtçu Parkı', lat: 40.9843, lng: 29.034, note: { tr: 'Sahile inen geniş park.', en: 'A wide park sloping down to the shore.' } },
      { name: 'Kalamış Parkı', lat: 40.98, lng: 29.0385, note: { tr: 'Marinaya bakan çimenler; akşamüstü sakin.', en: 'Lawns facing the marina; calm in the evening.' } },
    ],
  },
  {
    id: 'kuzguncuk',
    hood: 'uskudar',
    themes: ['photo', 'cats'],
    level: 'easy',
    title: { tr: 'Üsküdar’dan Kuzguncuk’a', en: 'From Üsküdar to Kuzguncuk' },
    summary: { tr: 'Boğaz kıyısından renkli ahşap evlerin köyüne.', en: 'Along the Bosphorus to a village of colourful wooden houses.' },
    stops: [
      { name: 'Üsküdar İskelesi', lat: 41.0268, lng: 29.0146, note: { tr: 'Kuzeye, sahil boyunca yürü.', en: 'Walk north along the shore.' } },
      { name: 'Paşalimanı', lat: 41.0315, lng: 29.0225, note: { tr: 'Boğaz’a bakan sakin kıyı.', en: 'A calm shore facing the Bosphorus.' } },
      { name: 'Kuzguncuk', lat: 41.0365, lng: 29.0305, note: { tr: 'Cami, kilise ve sinagog yan yana.', en: 'Mosque, church and synagogue side by side.' } },
      { name: 'İcadiye Caddesi', lat: 41.0378, lng: 29.033, note: { tr: 'Renkli ahşap evlerin sokağı.', en: 'The street of colourful wooden houses.' } },
    ],
  },
  {
    id: 'dolmabahce-besiktas',
    area: 'Beşiktaş',
    hue: '#1F4E79',
    themes: ['bosphorus', 'history', 'food'],
    level: 'moderate',
    title: { tr: 'Dolmabahçe’den Yıldız Parkı’na', en: 'From Dolmabahçe to Yıldız Park' },
    summary: { tr: 'Saray önünden Beşiktaş çarşısına, oradan tepedeki koruya.', en: 'Past the palace to the Beşiktaş market, then up to the hilltop park.' },
    stops: [
      { name: 'Kabataş İskelesi', lat: 41.0333, lng: 28.9933, note: { tr: 'Tramvay ve vapurların son durağı.', en: 'End of the tram line and a ferry pier.' } },
      { name: 'Dolmabahçe Saat Kulesi', lat: 41.0383, lng: 28.999, note: { tr: '1856’da tamamlanan sarayın önündeki saat kulesi.', en: 'The clock tower before the palace completed in 1856.' } },
      { name: 'Deniz Müzesi', lat: 41.0418, lng: 29.005, note: { tr: 'Kıyıdaki deniz müzesi; tarihî kayıklar.', en: 'The naval museum on the shore, with historic caiques.' } },
      { name: 'Beşiktaş Çarşısı', lat: 41.044, lng: 29.0045, note: { tr: 'Balıkçılar ve kahvaltı salonları.', en: 'Fishmongers and breakfast cafés.' } },
      { name: 'Yıldız Parkı', lat: 41.049, lng: 29.0125, note: { tr: 'Tepeye tırmanan büyük koru.', en: 'A large wooded park climbing the hill.' } },
    ],
  },
  {
    id: 'ortakoy-bebek',
    area: 'Arnavutköy · Bebek',
    hue: '#14506B',
    themes: ['bosphorus', 'photo'],
    level: 'moderate',
    title: { tr: 'Ortaköy’den Bebek’e Boğaz kıyısı', en: 'The Bosphorus shore from Ortaköy to Bebek' },
    summary: { tr: 'Köprünün altından yalılar ve balıkçı tekneleri boyunca koya.', en: 'From under the bridge past waterside mansions and fishing boats to the bay.' },
    stops: [
      { name: 'Ortaköy Meydanı', lat: 41.0476, lng: 29.0262, note: { tr: 'Boğaz Köprüsü’nün dibinde başla.', en: 'Start below the Bosphorus Bridge.' } },
      { name: 'Kuruçeşme', lat: 41.059, lng: 29.0345, note: { tr: 'Sahil parkında mola.', en: 'A break in the seaside park.' } },
      { name: 'Arnavutköy', lat: 41.0672, lng: 29.043, note: { tr: 'Kıyı boyunca ahşap yalılar.', en: 'Wooden mansions along the water.' } },
      { name: 'Bebek Parkı', lat: 41.077, lng: 29.0435, note: { tr: 'Koyun kıyısında park; Boğaz’ın en sakin görünümlerinden.', en: 'A park on the bay; one of the calmest Bosphorus views.' } },
    ],
  },
  {
    id: 'two-continents',
    area: 'Eminönü → Kadıköy',
    hue: '#0E4D6E',
    themes: ['bosphorus', 'history'],
    level: 'easy',
    title: { tr: 'İki kıta, bir vapur', en: 'Two continents, one ferry' },
    summary: { tr: 'Avrupa’da başla, yaklaşık 20 dakikalık vapurla Asya’ya geç, Kadıköy çarşısında bitir.', en: 'Start in Europe, cross to Asia on a ferry of about 20 minutes, finish in the Kadıköy market.' },
    stops: [
      { name: 'Gülhane Parkı', lat: 41.0135, lng: 28.981, note: { tr: 'Eski saray bahçesinden başla.', en: 'Start in the old palace garden.' } },
      { name: 'Sirkeci Garı', lat: 41.015, lng: 28.9765, note: { tr: 'Doğu Ekspresi’nin son durağı.', en: 'The Orient Express terminus.' } },
      { name: 'Eminönü İskelesi', lat: 41.0176, lng: 28.9738, note: { tr: 'Kadıköy vapuruna bin; simit al, martılara dikkat.', en: 'Board the Kadıköy ferry; grab a simit, mind the gulls.' } },
      { name: 'Kadıköy İskelesi', lat: 40.992, lng: 29.0232, by: 'ferry', note: { tr: 'Vapurdan Kız Kulesi ve tarihî yarımada görünür.', en: 'From the ferry you see the Maiden’s Tower and the old city.' } },
      { name: 'Kadıköy Çarşısı', lat: 40.9897, lng: 29.0255, note: { tr: 'Balıkçılar, turşucular ve çarşı kedileri.', en: 'Fishmongers, pickle shops and market cats.' } },
    ],
  },
  {
    id: 'chora',
    hood: 'balat',
    themes: ['history', 'photo'],
    level: 'moderate',
    title: { tr: 'Fener’den Kariye’ye Bizans izleri', en: 'Byzantine traces from Fener to Chora' },
    summary: { tr: 'Patrikhaneden yokuş yukarı, mozaikleriyle ünlü Kariye’ye ve sur dibindeki saraya.', en: 'Uphill from the Patriarchate to Chora, famous for its mosaics, and the palace by the walls.' },
    stops: [
      { name: 'Fener Rum Patrikhanesi', lat: 41.029, lng: 28.9517, note: { tr: 'Ekümenik Patrikhanenin merkezi.', en: 'Seat of the Ecumenical Patriarchate.' } },
      { name: 'Kariye Camii (Khora)', lat: 41.0312, lng: 28.939, note: { tr: 'Bizans mozaik ve freskleriyle ünlü yapı.', en: 'Famous for its Byzantine mosaics and frescoes.' } },
      { name: 'Tekfur Sarayı', lat: 41.034, lng: 28.9408, note: { tr: 'Surların dibindeki Bizans sarayı; bugün müze.', en: 'A Byzantine palace by the city walls, now a museum.' } },
    ],
  },
  {
    id: 'eyup-pierre-loti',
    area: 'Eyüp',
    hue: '#5B2A4E',
    themes: ['sunset', 'history'],
    level: 'moderate',
    title: { tr: 'Eyüp’ten Pierre Loti Tepesi’ne', en: 'From Eyüp to Pierre Loti Hill' },
    summary: { tr: 'Haliç’in ucunda tarihî bir cami ve şehrin en sevilen gün batımı tepelerinden biri.', en: 'A historic mosque at the head of the Golden Horn and one of the city’s favourite sunset hills.' },
    stops: [
      { name: 'Eyüp İskelesi', lat: 41.0452, lng: 28.938, note: { tr: 'Haliç vapuruyla da gelinir.', en: 'You can also arrive on the Golden Horn ferry.' } },
      { name: 'Eyüp Sultan Camii', lat: 41.0477, lng: 28.9339, note: { tr: '15. yüzyıldan beri ziyaret edilen cami; sessiz ve saygılı ol.', en: 'Visited since the 15th century; stay quiet and respectful.' } },
      { name: 'Pierre Loti Tepesi', lat: 41.0535, lng: 28.934, note: { tr: 'Patikayla ya da teleferikle çık; Haliç manzarası.', en: 'Climb the path or take the cable car; Golden Horn views.' } },
    ],
  },
  {
    id: 'buyukada',
    area: 'Büyükada',
    hue: '#2A5F7F',
    themes: ['cats', 'photo'],
    level: 'hard',
    title: { tr: 'Büyükada: köşklerden Aya Yorgi’ye', en: 'Büyükada: from the mansions to Aya Yorgi' },
    summary: { tr: 'Kediler ve ahşap köşklerle dolu adada iskeleden en yüksek tepeye. Adaya Kabataş ya da Bostancı’dan vapurla gidilir.', en: 'From the pier to the highest hill of an island full of cats and wooden mansions. Ferries leave from Kabataş or Bostancı.' },
    stops: [
      { name: 'Büyükada İskelesi', lat: 40.8762, lng: 29.1288, note: { tr: 'Adada özel araç yok; yürüyüş ve bisiklet.', en: 'No private cars on the island: walk or cycle.' } },
      { name: 'Çankaya Caddesi', lat: 40.8715, lng: 29.126, note: { tr: '19. yüzyıldan kalma bahçeli köşkler.', en: '19th-century mansions with gardens.' } },
      { name: 'Birlik Meydanı', lat: 40.861, lng: 29.122, note: { tr: 'Tepeye çıkan yolun başı; su al.', en: 'Foot of the hill road; bring water.' } },
      { name: 'Aya Yorgi Kilisesi', lat: 40.853, lng: 29.118, note: { tr: 'Adanın tepesindeki manastır; dik ama manzaralı bir yokuş.', en: 'The monastery on the summit; a steep climb with a view.' } },
    ],
  },
];

/** Yürüyüş mesafesi: duraklar arası kuş uçuşu toplamı × 1,3 (sokaklar düz gitmez). */
export const WALK_FACTOR = 1.3;
/** Kedilere ve manzaraya bakarak yavaş yürüyüş hızı (km/sa) ve durak başına mola. */
export const WALK_KMH = 4;
export const STOP_MIN = 10;

/** Vapur hızı (km/sa, kuş uçuşu) ve iskelede bekleme payı (dakika). */
export const FERRY_KMH = 15;
export const FERRY_WAIT_MIN = 10;

/** Yürüyüş mesafesi (vapur ayakları hariç). */
export function routeMeters(r: Pick<WalkRoute, 'stops'>): number {
  let m = 0;
  for (let i = 1; i < r.stops.length; i++) if (r.stops[i].by !== 'ferry') m += distanceMeters(r.stops[i - 1], r.stops[i]);
  return Math.round(m * WALK_FACTOR);
}

/** Vapurla geçilen ayakların dakikası (bekleme dahil). */
export function routeFerryMinutes(r: Pick<WalkRoute, 'stops'>): number {
  let min = 0;
  for (let i = 1; i < r.stops.length; i++)
    if (r.stops[i].by === 'ferry') min += (distanceMeters(r.stops[i - 1], r.stops[i]) / 1000 / FERRY_KMH) * 60 + FERRY_WAIT_MIN;
  return min;
}

/** Tahmini süre (dakika), 5 dakikaya yuvarlanır. */
export function routeMinutes(r: Pick<WalkRoute, 'stops'>): number {
  const walk = (routeMeters(r) / 1000 / WALK_KMH) * 60;
  return Math.max(15, Math.round((walk + routeFerryMinutes(r) + STOP_MIN * r.stops.length) / 5) * 5);
}

/** Kartta görünen yer adı: semt ya da rotanın kendi bölgesi. */
export function routeArea(r: Pick<WalkRoute, 'hood' | 'area'>): string {
  return r.area ?? (r.hood ? hoodById(r.hood)?.name : undefined) ?? '';
}

/** Kart tonu: semtin tonu ya da rotanın kendi tonu. */
export function routeHue(r: Pick<WalkRoute, 'hood' | 'hue'>): string | undefined {
  return r.hue ?? (r.hood ? hoodById(r.hood)?.hue : undefined);
}

export function routesWithTheme(theme: RouteTheme | 'all', list: WalkRoute[] = ROUTES): WalkRoute[] {
  return theme === 'all' ? list : list.filter((r) => r.themes.includes(theme));
}

export function hoodById(id: string): Hood | undefined {
  return HOODS.find((h) => h.id === id);
}
export function routeById(id: string): WalkRoute | undefined {
  return ROUTES.find((r) => r.id === id);
}

/** Konuma göre en yakından uzağa: rotalar başlangıç noktalarına göre sıralanır. */
export function routesNear(p: LatLng): { route: WalkRoute; meters: number }[] {
  return ROUTES.map((route) => ({ route, meters: Math.round(distanceMeters(p, route.stops[0])) })).sort((a, b) => a.meters - b.meters);
}
