// Keşfet'teki kısa yazı: "İstanbul ve kedileri". Yalnızca kaynağı bulunan, doğrulanabilir bilgiler;
// emin olunmayan anlatılar "anlatılır" diye işaretlenir. Kaynaklar sayfanın sonunda listelenir.
type Txt = { tr: string; en: string };

export type StoryPart = { title: Txt; body: Txt };

export const STORY_TITLE: Txt = { tr: 'İstanbul ve kedileri', en: 'Istanbul and its cats' };
export const STORY_LEAD: Txt = {
  tr: 'Bu şehirde kediler sokağın misafiri değil, mahallenin sakini. Kısa bir hikâye.',
  en: 'In this city cats are not visitors to the street, they are residents of the neighbourhood. A short story.',
};

export const STORY: StoryPart[] = [
  {
    title: { tr: 'Mahallenin ortak kedisi', en: 'Everyone’s cat' },
    body: {
      tr: 'İstanbul’da sokak kedilerinin çoğu tek bir kişinin değil, bütün mahallenindir. Esnaf kapı önüne su koyar, komşular mama bırakır, kışın kartondan ya da tahtadan kedi evleri belirir. Kedi de dükkândan dükkâna, merdivenden kaldırıma kendi turunu atar.',
      en: 'Most of Istanbul’s street cats belong not to one person but to the whole neighbourhood. Shopkeepers put out water, neighbours leave food, and in winter little cardboard or wooden cat houses appear. The cat makes its own rounds, from shop to shop and step to pavement.',
    },
  },
  {
    title: { tr: 'Vakıflardan bugüne', en: 'From foundations to today' },
    body: {
      tr: 'Osmanlı döneminde bazı vakıfların gelirlerinin bir kısmını sokak hayvanlarının ve kuşların beslenmesine ayırdığı bilinir. Hayvanlara iyi bakma geleneği bugün de sürer: Türkiye’de 2004’ten beri yürürlükte olan 5199 sayılı Hayvanları Koruma Kanunu, hayvanlara eziyeti yasaklar.',
      en: 'In Ottoman times some charitable foundations are known to have set aside part of their income to feed street animals and birds. The tradition of caring for animals continues: Turkey’s Animal Protection Law no. 5199, in force since 2004, prohibits cruelty to animals.',
    },
  },
  {
    title: { tr: 'Ünlü İstanbul kedileri', en: 'Famous Istanbul cats' },
    body: {
      tr: 'Ayasofya’nın kedisi Gli, 2009’da ABD Başkanı Barack Obama’nın ziyaretinde sevilirken çekilen fotoğraflarla dünyaca tanındı; 2020’de öldü. Kadıköy Ziverbey’de kaldırımda yaslanarak oturuşuyla internette ünlenen Tombili için 2016’da, öldükten sonra, aynı pozda bir heykel yapıldı.',
      en: 'Gli, the cat of Hagia Sophia, became world famous after being photographed with US President Barack Obama during his 2009 visit; she died in 2020. Tombili, who became an internet favourite for leaning back on a pavement in Ziverbey, Kadıköy, was given a statue in the same pose in 2016, after her death.',
    },
  },
  {
    title: { tr: 'Beyaz perdede', en: 'On the big screen' },
    body: {
      tr: 'Ceyda Torun’un 2016 yapımı belgeseli “Kedi”, İstanbul’un farklı semtlerinde yaşayan yedi sokak kedisini ve onlara bakan insanları anlatır. Şehrin kedilerle ilişkisini merak edenler için güzel bir başlangıç.',
      en: 'Ceyda Torun’s 2016 documentary “Kedi” follows seven street cats in different Istanbul neighbourhoods and the people who look after them. A lovely place to start if you are curious about the city’s bond with its cats.',
    },
  },
  {
    title: { tr: 'Kedilerle tanışırken', en: 'Meeting the cats' },
    body: {
      tr: 'Yavaş yaklaş, çömel ve elini koklamasına izin ver. Fotoğrafta flaş kullanma, uyuyan kediyi uyandırma. Su kabı boşsa doldurmak en güzel teşekkürdür. Yaralı ya da hasta bir kedi görürsen Yardım sayfasına bak.',
      en: 'Approach slowly, crouch down and let the cat sniff your hand. Skip the flash and don’t wake a sleeping cat. Refilling an empty water bowl is the nicest thank-you. If you see an injured or sick cat, check the Help page.',
    },
  },
];

export const STORY_SOURCES: Txt = {
  tr: 'Kaynaklar: 5199 sayılı Hayvanları Koruma Kanunu (Resmî Gazete, 1 Temmuz 2004); Gli, Tombili ve “Kedi” belgeseli hakkındaki haberler ve Vikipedi maddeleri.',
  en: 'Sources: Animal Protection Law no. 5199 (Official Gazette, 1 July 2004); news coverage and Wikipedia articles on Gli, Tombili and the documentary “Kedi”.',
};
