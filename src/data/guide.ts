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

export type RouteStop = { name: string; lat: number; lng: number; note: L10n };

export type WalkRoute = {
  id: string;
  hood: string; // Hood.id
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
    title: { tr: 'Beşiktaş’tan Ortaköy’e Boğaz yürüyüşü', en: 'Bosphorus walk from Beşiktaş to Ortaköy' },
    summary: { tr: 'Sahil boyunca köprünün altındaki meydana.', en: 'Along the shore to the square below the bridge.' },
    stops: [
      { name: 'Beşiktaş İskelesi', lat: 41.0418, lng: 29.0063, note: { tr: 'Sahil yolunu kuzeye doğru izle.', en: 'Follow the coast road north.' } },
      { name: 'Çırağan', lat: 41.0435, lng: 29.0155, note: { tr: 'Saray duvarları boyunca yürü.', en: 'Walk along the palace walls.' } },
      { name: 'Ortaköy Meydanı', lat: 41.0476, lng: 29.0262, note: { tr: 'Kumpir sırasını izleyen kediler.', en: 'Cats watching the kumpir queue.' } },
    ],
  },
  // Turistler için ek rotalar (2026-12-15): ilk kez gelenlerin en çok yürüdüğü yollar, kedili duraklarla.
  {
    id: 'bazaars',
    hood: 'sultanahmet',
    title: { tr: 'Kapalıçarşı’dan Mısır Çarşısı’na', en: 'From the Grand Bazaar to the Spice Bazaar' },
    summary: { tr: 'Dünyanın en eski kapalı çarşılarından birinden baharat kokulu yokuşlarla Haliç kıyısına.', en: 'From one of the oldest covered markets in the world down spice-scented lanes to the Golden Horn.' },
    stops: [
      { name: 'Kapalıçarşı', lat: 41.0107, lng: 28.968, note: { tr: 'Yüzyıllardır açık bir çarşı; dükkân kedileri kapı önlerinde uyur.', en: 'A market open for centuries; shop cats nap in the doorways.' } },
      { name: 'Çemberlitaş', lat: 41.0086, lng: 28.9713, note: { tr: 'Konstantin’in 4. yüzyıldan kalma porfir sütunu.', en: 'Constantine’s 4th-century porphyry column.' } },
      { name: 'Mahmutpaşa Yokuşu', lat: 41.0143, lng: 28.9712, note: { tr: 'Kalabalık, kokulu, gürültülü: şehrin en canlı yokuşu.', en: 'Crowded, fragrant and loud: the city’s liveliest slope.' } },
      { name: 'Mısır Çarşısı', lat: 41.0165, lng: 28.9706, note: { tr: 'Baharat, lokum ve kuru meyve tezgâhları.', en: 'Stalls of spices, Turkish delight and dried fruit.' } },
      { name: 'Eminönü İskelesi', lat: 41.0172, lng: 28.974, note: { tr: 'Balık ekmek ve martılar; vapurla Boğaz’a açılabilirsin.', en: 'Fish sandwiches and gulls; hop on a ferry to the Bosphorus.' } },
    ],
  },
  {
    id: 'topkapi-gulhane',
    hood: 'sultanahmet',
    title: { tr: 'Topkapı Sarayı ve Sarayburnu', en: 'Topkapı Palace and Seraglio Point' },
    summary: { tr: 'Saray avlularından gölgeli parka, oradan iki denizin buluştuğu burna.', en: 'From the palace courtyards to a shady park and the point where two seas meet.' },
    stops: [
      { name: 'Ayasofya Meydanı', lat: 41.0081, lng: 28.9785, note: { tr: 'Gli’nin yıllarca ziyaretçi karşıladığı meydan.', en: 'The square where Gli greeted visitors for years.' } },
      { name: 'Topkapı Sarayı (Bab-ı Hümayun)', lat: 41.0093, lng: 28.9814, note: { tr: 'Osmanlı sultanlarının sarayına giriş kapısı.', en: 'The gate into the palace of the Ottoman sultans.' } },
      { name: 'Arkeoloji Müzeleri', lat: 41.0117, lng: 28.9813, note: { tr: 'Bahçesi sakin; kediler antik taşların arasında.', en: 'A calm garden; cats among ancient stones.' } },
      { name: 'Gülhane Parkı', lat: 41.0135, lng: 28.9815, note: { tr: 'Çınarların altında mola.', en: 'A break under the plane trees.' } },
      { name: 'Sarayburnu', lat: 41.0163, lng: 28.9858, note: { tr: 'Haliç, Boğaz ve Marmara’nın buluştuğu kıyı.', en: 'Where the Golden Horn, Bosphorus and Marmara meet.' } },
    ],
  },
  {
    id: 'istiklal',
    hood: 'galata',
    title: { tr: 'İstiklal Caddesi: Taksim’den Tünel’e', en: 'İstiklal Avenue: Taksim to Tünel' },
    summary: { tr: 'Kırmızı nostaljik tramvayın yolu; pasajlar, kitapçılar ve kapı önü kedileri.', en: 'Along the red heritage tram line: arcades, bookshops and doorstep cats.' },
    stops: [
      { name: 'Taksim Meydanı', lat: 41.0369, lng: 28.985, note: { tr: 'Nostaljik tramvayın başladığı yer.', en: 'Where the heritage tram starts.' } },
      { name: 'Çiçek Pasajı', lat: 41.0343, lng: 28.9786, note: { tr: '19. yüzyıldan kalma tarihî pasaj.', en: 'A historic 19th-century arcade.' } },
      { name: 'Galatasaray Meydanı', lat: 41.0333, lng: 28.9776, note: { tr: 'Caddenin ortası; yan sokaklara sap.', en: 'The middle of the avenue; dip into the side streets.' } },
      { name: 'Asmalımescit', lat: 41.0306, lng: 28.9748, note: { tr: 'Meyhaneler ve dar sokaklar; kediler masaların altında.', en: 'Taverns and narrow lanes; cats under the tables.' } },
      { name: 'Tünel Meydanı', lat: 41.0283, lng: 28.9739, note: { tr: '1875’ten beri çalışan Tünel füniküleri burada.', en: 'Home of the Tünel funicular, running since 1875.' } },
    ],
  },
  {
    id: 'karakoy-galataport',
    hood: 'karakoy',
    title: { tr: 'Karaköy’den Galataport’a sanat yürüyüşü', en: 'Karaköy to Galataport art walk' },
    summary: { tr: 'Bankalar Caddesi’nin taş binalarından deniz kıyısındaki müzeye.', en: 'From the stone banks of Bankalar Caddesi to the museum on the water.' },
    stops: [
      { name: 'Karaköy İskelesi', lat: 41.0221, lng: 28.9768, note: { tr: 'Vapurdan in, balıkçıların önünden geç.', en: 'Step off the ferry and pass the fishmongers.' } },
      { name: 'Bankalar Caddesi (SALT Galata)', lat: 41.0238, lng: 28.9737, note: { tr: 'Eski Osmanlı Bankası binası; ücretsiz sergiler.', en: 'The former Ottoman Bank building; free exhibitions.' } },
      { name: 'Karaköy ara sokakları', lat: 41.0246, lng: 28.978, note: { tr: 'Kafeler ve duvar resimleri; kedi kapları kapı önlerinde.', en: 'Cafés and murals; cat bowls at the doorsteps.' } },
      { name: 'Galataport sahili', lat: 41.0258, lng: 28.981, note: { tr: 'Denize açılan geniş yürüyüş yolu.', en: 'A wide promenade along the water.' } },
      { name: 'İstanbul Modern', lat: 41.0263, lng: 28.9838, note: { tr: 'Çağdaş sanat müzesi, deniz kıyısında.', en: 'The contemporary art museum by the sea.' } },
    ],
  },
  {
    id: 'moda-bahariye',
    hood: 'moda',
    title: { tr: 'Altıyol’dan Moda Burnu’na', en: 'From Altıyol to Moda Point' },
    summary: { tr: 'Kadıköy’ün boğa heykelinden opera sokağına, oradan gün batımı kıyısına.', en: 'From Kadıköy’s bull statue past the opera house to the sunset shore.' },
    stops: [
      { name: 'Altıyol (Boğa heykeli)', lat: 40.9903, lng: 29.0292, note: { tr: 'Kadıköy’ün herkesin bildiği buluşma noktası.', en: 'Kadıköy’s best-known meeting point.' } },
      { name: 'Bahariye Caddesi', lat: 40.9873, lng: 29.0298, note: { tr: 'Tarihî Süreyya Operası bu caddede.', en: 'The historic Süreyya Opera House is on this street.' } },
      { name: 'Kadife Sokak', lat: 40.9862, lng: 29.0275, note: { tr: 'Renkli evler ve sokak kedileri.', en: 'Colourful houses and street cats.' } },
      { name: 'Moda İskelesi', lat: 40.9836, lng: 29.0226, note: { tr: 'Küçük, eski bir iskele; deniz kenarında çay.', en: 'A small old pier; tea by the sea.' } },
      { name: 'Moda Burnu', lat: 40.9794, lng: 29.0247, note: { tr: 'Tarihî yarımadaya karşı gün batımı.', en: 'Sunset facing the historic peninsula.' } },
    ],
  },
  {
    id: 'yeldegirmeni',
    hood: 'kadikoy',
    title: { tr: 'Haydarpaşa ve Yeldeğirmeni duvar resimleri', en: 'Haydarpaşa and the Yeldeğirmeni murals' },
    summary: { tr: 'Tarihî tren garından duvar resimleriyle dolu sakin mahalleye.', en: 'From the historic train station to a quiet neighbourhood full of murals.' },
    stops: [
      { name: 'Kadıköy İskelesi', lat: 40.992, lng: 29.0232, note: { tr: 'Sahil boyunca kuzeye yürü.', en: 'Walk north along the shore.' } },
      { name: 'Haydarpaşa Garı', lat: 40.9969, lng: 29.0192, note: { tr: '1909’da açılan, denizin üstündeki tren garı.', en: 'The station on the water, opened in 1909.' } },
      { name: 'Yeldeğirmeni', lat: 40.9952, lng: 29.0285, note: { tr: 'Kocaman duvar resimleri ve mahalle kedileri.', en: 'Giant murals and neighbourhood cats.' } },
      { name: 'Kadıköy Çarşısı', lat: 40.9897, lng: 29.0255, note: { tr: 'Yürüyüşü bir simit ve çayla bitir.', en: 'Finish with a simit and tea.' } },
    ],
  },
  {
    id: 'kuzguncuk',
    hood: 'uskudar',
    title: { tr: 'Kuzguncuk’un renkli sokakları', en: 'The colourful streets of Kuzguncuk' },
    summary: { tr: 'Üsküdar’dan Boğaz kıyısıyla dizilerde görülen ahşap evlerin köyüne.', en: 'From Üsküdar along the Bosphorus to a village of wooden houses seen in TV series.' },
    stops: [
      { name: 'Üsküdar İskelesi', lat: 41.0268, lng: 29.0146, note: { tr: 'Kıyı yolunu kuzeye doğru izle.', en: 'Follow the shore road north.' } },
      { name: 'Paşalimanı sahili', lat: 41.0318, lng: 29.0218, note: { tr: 'Balıkçılar ve köprü manzarası.', en: 'Anglers and a view of the bridge.' } },
      { name: 'Kuzguncuk İskelesi', lat: 41.0358, lng: 29.0297, note: { tr: 'Mahalleye buradan gir.', en: 'Enter the village here.' } },
      { name: 'İcadiye Caddesi', lat: 41.0368, lng: 29.0322, note: { tr: 'Renkli ahşap evler, bostan ve kapı önü kedileri.', en: 'Colourful wooden houses, a garden and doorstep cats.' } },
    ],
  },
  {
    id: 'yildiz-park',
    hood: 'ortakoy',
    title: { tr: 'Yıldız Parkı’ndan Ortaköy’e', en: 'Yıldız Park down to Ortaköy' },
    summary: { tr: 'Beşiktaş çarşısından korulu tepeye, oradan Boğaz kıyısına iniş.', en: 'From Beşiktaş market up a wooded hill, then down to the Bosphorus.' },
    stops: [
      { name: 'Beşiktaş Çarşısı', lat: 41.0433, lng: 29.0052, note: { tr: 'Kahvaltıcılar ve balıkçılar; kediler tezgâh altında.', en: 'Breakfast cafés and fishmongers; cats under the stalls.' } },
      { name: 'Yıldız Parkı girişi', lat: 41.0466, lng: 29.0127, note: { tr: 'Eski saray korusu; serin ve yeşil.', en: 'A former palace grove; cool and shady.' } },
      { name: 'Malta Köşkü', lat: 41.0493, lng: 29.0144, note: { tr: 'Tepede çay molası.', en: 'A tea break on the hill.' } },
      { name: 'Ortaköy Meydanı', lat: 41.0476, lng: 29.0262, note: { tr: 'Köprünün altında kumpir ve kediler.', en: 'Kumpir and cats below the bridge.' } },
    ],
  },
];

/** Yürüyüş mesafesi: duraklar arası kuş uçuşu toplamı × 1,3 (sokaklar düz gitmez). */
export const WALK_FACTOR = 1.3;
/** Kedilere ve manzaraya bakarak yavaş yürüyüş hızı (km/sa) ve durak başına mola. */
export const WALK_KMH = 4;
export const STOP_MIN = 10;

export function routeMeters(r: Pick<WalkRoute, 'stops'>): number {
  let m = 0;
  for (let i = 1; i < r.stops.length; i++) m += distanceMeters(r.stops[i - 1], r.stops[i]);
  return Math.round(m * WALK_FACTOR);
}

/** Tahmini süre (dakika), 5 dakikaya yuvarlanır. */
export function routeMinutes(r: Pick<WalkRoute, 'stops'>): number {
  const walk = (routeMeters(r) / 1000 / WALK_KMH) * 60;
  return Math.max(15, Math.round((walk + STOP_MIN * r.stops.length) / 5) * 5);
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
