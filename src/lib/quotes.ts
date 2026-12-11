// Önceden yazılmış replik havuzu (yapay zekâ maliyeti yok).
// minBond: replik hangi bağ seviyesinde açılır. 5 = "Mahalle ailesi" yeni replikleri.
export type Quote = { id: string; tr: string; en: string; minBond: number };

export const QUOTES: Quote[] = [
  { id: 'kule', minBond: 1, tr: 'Kuleye çıkmak için bilet aldın mı? Ben aldım. Altı yıl oldu, hâlâ çıkmadım.', en: 'Did you buy a ticket for the tower? I did. Six years ago. Still haven’t gone up.' },
  { id: 'vapur', minBond: 1, tr: 'Vapuru kaçırdım diye üzülme. Ben her gün kaçırıyorum, bak ne kadar sakinim.', en: 'Missed the ferry? I miss it every day. Look how calm I am.' },
  { id: 'simit', minBond: 1, tr: 'Simitçiyle aramızda özel bir anlaşma var. Detayları gizli.', en: 'The simit seller and I have an arrangement. The details are classified.' },
  { id: 'emlak', minBond: 1, tr: 'Bu basamak benim. Kira yok, aidat yok, manzara Boğaz.', en: 'This step is mine. No rent, no fees, Bosphorus view.' },
  { id: 'turist', minBond: 1, tr: 'Fotoğrafımı çektin, şimdi beni etiketlemeyi unutma.', en: 'You took my photo. Now don’t forget to tag me.' },
  { id: 'trafik', minBond: 1, tr: 'Trafik mi? Ben duvardan gidiyorum.', en: 'Traffic? I take the wall.' },
  { id: 'cay', minBond: 1, tr: 'Çay ocağının önü günün en iyi toplantı yeri. Gündem: uyku.', en: 'The tea stall is the best meeting spot. Agenda: naps.' },
  { id: 'martı', minBond: 1, tr: 'Martılarla sınır anlaşmazlığı sürüyor. Şimdilik ateşkes.', en: 'Border dispute with the seagulls is ongoing. Ceasefire, for now.' },
  { id: 'yokus', minBond: 1, tr: 'Bu yokuşu sen nefes nefese çıktın. Ben iki zıplamada.', en: 'You climbed this hill gasping. I did it in two jumps.' },
  { id: 'patron', minBond: 1, tr: 'Dükkânın sahibi o sanıyor. Tatlı bir yanılgı.', en: 'He thinks he owns the shop. Sweet misunderstanding.' },
  { id: 'gunes', minBond: 1, tr: 'Saat dörtte güneş tam bu kaldırıma vurur. Randevumu iptal etme.', en: 'At four the sun hits exactly this pavement. Don’t make me cancel.' },
  { id: 'harita', minBond: 1, tr: 'Haritada beni buldun ama ben seni çoktan bulmuştum.', en: 'You found me on the map. I found you long before.' },
  { id: 'rehber', minBond: 1, tr: 'Rehber kitabında yokum ama mahallenin asıl rehberi benim.', en: 'I’m not in the guidebook, but I am the guide.' },
  { id: 'kapı', minBond: 1, tr: 'Her kapı bana açılır. Açılmayanı da beklerim, sabrım çok.', en: 'Every door opens for me. The ones that don’t, I wait. I’m patient.' },
  { id: 'yagmur', minBond: 1, tr: 'Yağmur yağınca kafeler beni içeri alıyor. Planlı bir hayat.', en: 'When it rains, the cafés let me in. A well-planned life.' },
  { id: 'ezan', minBond: 1, tr: 'Şehrin sesi değişir, ben aynı köşede kalırım.', en: 'The city’s sounds change. I stay on the same corner.' },
  { id: 'poz', minBond: 1, tr: 'Bu açıdan değil, sol profilim daha iyi.', en: 'Not this angle. My left side is better.' },
  { id: 'kedi_dostu', minBond: 1, tr: 'Bana dokunmadan sevdiğin için teşekkürler. Görgülüsün.', en: 'Thanks for admiring without touching. You have manners.' },
  { id: 'kopru', minBond: 1, tr: 'İki kıta arasında yaşıyorum ama ikisine de aynı mesafedeyim: uykuya.', en: 'I live between two continents, equally close to both: sleep.' },
  { id: 'kalabalik', minBond: 1, tr: 'Bu kalabalıkta beni fark ettin. Gözün keskin, kaşif.', en: 'You spotted me in this crowd. Sharp eyes, explorer.' },
  { id: 'mahalle', minBond: 5, tr: 'Artık mahalledensin. Bakkala selam söyle, benden geldiğini anlar.', en: 'You’re from the neighborhood now. Say hi to the grocer, he’ll know I sent you.' },
  { id: 'sir', minBond: 5, tr: 'Sana bir sır: Kule’nin en güzel hali gece, arka sokaktan.', en: 'A secret: the tower looks best at night, from the back street.' },
  { id: 'aile', minBond: 5, tr: 'Seni görünce kuyruğum kendiliğinden kalkıyor. Kimseye söyleme.', en: 'My tail goes up when I see you. Don’t tell anyone.' },
  { id: 'efsane', minBond: 6, tr: 'Efsaneler birbirini tanır. Hoş geldin.', en: 'Legends recognize each other. Welcome.' },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Her kedi aynı ana repliğe sahiptir (ortak karakter). Bağ seviyesi yükseldikçe yenileri açılır. */
export function quoteForCat(catId: string, bond: number): Quote {
  const base = QUOTES.filter((q) => q.minBond === 1);
  const unlocked = QUOTES.filter((q) => q.minBond > 1 && q.minBond <= bond);
  if (unlocked.length > 0) return unlocked[hash(catId + bond) % unlocked.length];
  return base[hash(catId) % base.length];
}
