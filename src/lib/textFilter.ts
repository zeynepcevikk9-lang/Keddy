// Yorum süzgeci: küfür, hakaret (TR + EN) açık adres / kesin konum ve telefon numarası paylaşımı.
// Sunucu aynı kuralları zorunlu kılar (supabase/migrations/0017_comment_filter.sql, keddy_text_problem; küfür listesi 0019_security_hardening.sql);
// listeler SQL ile birebir aynıdır (tests/textFilter.test.ts karşılaştırır).
//
// Sözcükler "katlanmış" yazılır: küçük harf, tekrar eden harfler tek ("salllak" → "salak"), ı her zaman i'den ayrı.
// "Sade" listelerde ç/ğ/ö/ş/ü de sadeleşir; "Türkçe harfli" listelerde kalır, çünkü sade hâli masumdur:
// göt/got (İngilizce), piç/pic, sik/şık. "götür", "sıkıcı", "yara", "eksiktir", "yalayarak" gibi sözcükler takılmaz.

/** Sözcüğün tamamı (sade). */
export const EXACT = [
  'amk', 'amq', 'aq', 'mk', 'mq', 'oc', 'skm', 'amını', 'amın', 'ipne', 'pust', 'mal', 'malsin', 'malsın', 'malmisin', 'malmısın',
  'sex', 'seks', 'dick', 'cock', 'pusy', 'niger', 'niga', 'fag', 'rape', 'twat', 'penis', 'vagina', 'kys', 'dumb', 'moron', 'morons', 'gotune', 'gotunu', 'gotun',
  'fck', 'fuk',
];
/** Sözcüğün tamamı (Türkçe harfli). */
export const EXACT_TR = ['göt', 'götü', 'götüm', 'götün', 'götüne', 'götünü', 'götüme', 'götler', 'götoş', 'sik', 'sikis', 'sikiş', 'sikin', 'sikini', 'sikine', 'sıktır'];
/** Sözcüğün başı (sade). */
export const PREFIX = [
  'orospu', 'orosbu', 'oruspu', 'orspu', 'amcik', 'amcık', 'aminak', 'amınak', 'aminis', 'amınıs', 'amına', 'amnako', 'amnak', 'yarak', 'yarag', 'dalyarak',
  'hasikt', 'asiktir', 'sktr', 'sktir', 'pezeven', 'pezevek', 'yavsak', 'gotver', 'gotlek', 'kaltak', 'surtuk', 'fahise', 'kerhane', 'kahpe', 'gavat', 'tasak', 'ibne', 'kevase', 'godos',
  'avradini', 'avradını', 'boktan', 'gebersin', 'geberin',
  'salak', 'aptal', 'gerizekal', 'gerzek', 'serefsiz', 'namusuz', 'haysiyetsiz', 'dangalak', 'ahmak', 'embesil', 'beyinsiz', 'lavuk', 'hoduk', 'andaval', 'denyo', 'soysuz',
  'fuck', 'motherf', 'bitch', 'shit', 'cunt', 'whore', 'slut', 'porn', 'fagot', 'nigers', 'hitler', 'rapist', 'ashole', 'bastard', 'wanker', 'retard', 'idiot', 'stupid',
  'siqt', 'kahbe', 'salaq', 'ibine',
];
/** Sözcüğün başı (Türkçe harfli). */
export const PREFIX_TR = ['sikt', 'siker', 'sikey', 'sikec', 'sikim', 'sikik', 'sikiyo', 'sikise', 'sikişe', 'sikişm', 'sıktir', 'piç'];
/** Sözcüğün herhangi bir yeri (sade). */
export const CONTAINS = ['orospu', 'pezevenk', 'hasiktir', 'sikeyim', 'amcik', 'amcık', 'gerizekal', 'fuck'];
/** Yan yana sözcükler (sade); son sözcük devam edebilir ("amina koyayim"). */
export const PHRASES = ['amina ko', 'amına ko', 'amina so', 'amına so', 'geri zekal', 'ana avrat', 'anani si', 'ananı si', 'ananizi si', 'ananızı si', 'got ver', 'got lale', 'it oglu it', 'kill yourself'];
/** Sade hâli masum olduğu için yalnızca rakam/simgeyle yazılınca ("p1c", "g0t") takılanlar. */
export const LEET_EXACT = ['pic', 'got'];

const LETTER = 'a-zçğöşüı';
const CYR: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', О: 'O', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X', а: 'a', е: 'e', к: 'k', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', І: 'i' };
const ACCENT: Record<string, string> = { â: 'a', î: 'i', û: 'u', é: 'e', è: 'e', ë: 'e', á: 'a', à: 'a', ä: 'a', ó: 'o', ò: 'o', í: 'i', ì: 'i', ú: 'u', ù: 'u', ñ: 'n' };
const PLAIN: Record<string, string> = { ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u' };
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };
const map = (s: string, m: Record<string, string>) => [...s].map((c) => m[c] ?? c).join('');

/** Görünmez karakterler, benzer Kiril harfleri ve aksanlar temizlenir; Türkçe küçük harf. */
function soften(raw: string, dottedI = false): string {
  let s = map(raw.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, ''), CYR);
  if (dottedI) s = s.replace(/I/g, 'i');
  return map(s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase(), ACCENT);
}
const plain = (s: string) => map(s, PLAIN);
const squeeze = (s: string) => s.replace(/([^*])\1+/gu, '$1');

type Found = { words: string[]; extra: string[]; masks: string[]; leet: string[] };

function scan(text: string): Found {
  const out: Found = { words: [], extra: [], masks: [], leet: [] };
  let run = '';
  const flush = () => {
    if (run.length >= 3) out.extra.push(squeeze(run));
    run = '';
  };
  for (const part of text.split(/\s+/)) {
    let tok = part.replace(/^[@#]+/, '');
    if (!tok) continue;
    const letters = tok.replace(new RegExp(`[^${LETTER}]`, 'g'), '').length;
    let leet = false;
    if (letters >= 2) {
      const before = tok.replace(/[0-9]+$/, '');
      tok = map(before, LEET).replace(new RegExp(`!(?=[${LETTER}])`, 'g'), 'i');
      leet = tok !== before;
    }
    if (new RegExp(`[${LETTER}]\\*+[${LETTER}]`).test(tok)) out.masks.push(squeeze(tok.replace(new RegExp(`[^${LETTER}*]`, 'g'), '').replace(/^\*+|\*+$/g, '')));
    const pieces = tok.split(new RegExp(`[^${LETTER}]+`)).filter(Boolean);
    for (const p of pieces) (leet ? out.leet : out.words).push(squeeze(p));
    if (leet) for (const p of pieces) out.words.push(squeeze(p));
    const joined = pieces.join('');
    // "a.m.k", "si.kt.ir": yalnızca kısa parçalar birleştirilir ("yara.kapandı" birleşmez).
    if (pieces.length >= 2 && joined.length >= 3 && pieces.every((p) => p.length <= 3)) out.extra.push(squeeze(joined));
    // "o r o s p u"
    if (joined.length === 1) run += joined;
    else if (joined) flush();
  }
  flush();
  return out;
}

const starts = (list: string[], w: string) => list.some((b) => w.startsWith(b));
function badWord(w: string): boolean {
  const p = plain(w);
  return EXACT_TR.includes(w) || starts(PREFIX_TR, w) || EXACT.includes(p) || starts(PREFIX, p) || CONTAINS.some((b) => p.includes(b));
}
/** "s*ktir", "a*k": yıldız herhangi bir harf yerine geçer. */
function badMask(m: string): boolean {
  const fits = (pat: string, b: string) => [...pat].length === b.length && [...pat].every((c, i) => c === '*' || c === b[i]);
  const prefix = (pat: string, b: string) => pat.length >= b.length && pat.slice(0, b.length).replace(/\*/g, '').length >= 2 && fits(pat.slice(0, b.length), b);
  const p = plain(m);
  return EXACT_TR.some((b) => fits(m, b)) || PREFIX_TR.some((b) => prefix(m, b)) || EXACT.some((b) => fits(p, b)) || PREFIX.some((b) => prefix(p, b));
}

/** Küfür ya da hakaret var mı? */
export function hasBadWords(raw: string): boolean {
  const f = scan(soften(raw));
  if ([...f.words, ...f.extra].some(badWord) || f.masks.some(badMask) || f.leet.some((w) => LEET_EXACT.includes(w))) return true;
  const line = ` ${f.words.map(plain).join(' ')} `;
  if (PHRASES.some((p) => line.includes(` ${p}`))) return true;
  // Büyük harfle ve noktasız yazım: "SIKTIR GIT" (yalnızca uzun, kesin başlangıçlar).
  if (raw.includes('I')) {
    const g = scan(soften(raw, true));
    return [...g.words, ...g.extra].some((w) => starts(PREFIX_TR, w) || starts(PREFIX, plain(w)));
  }
  return false;
}

// --- Açık adres / kesin konum ---
const flat = (raw: string) => plain(soften(raw)).replace(/ı/g, 'i');
const STREET = 'sokak|sokagi|sok|sk|cadde|caddesi|cad|cd|bulvari|blv|apartmani|apt|mahallesi|mah|mh';
const ADDRESS = [
  /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]{2,6}\/maps|maps\.google|maps\.apple\.com|openstreetmap\.org|yandex\.[a-z.]{2,6}\/(maps|harita)|waze\.com)/,
  /4[01][.,][0-9]{3,}[^0-9]{1,6}2[789][.,][0-9]{3,}/,
  new RegExp(`\\b(${STREET})\\b[^]{0,30}\\bno\\b\\s*[:.]?\\s*[0-9]`),
  new RegExp(`\\bno\\s*[:.]?\\s*[0-9]{1,4}\\b[^]{0,20}\\b(${STREET})\\b`),
  /\b(sokak|sokagi|sok|sk|caddesi|cad|cd)\b\.?\s*[0-9]{1,4}\s*(\/\s*[0-9]+|$|[,.])/,
];
/** Kapı numaralı adres, koordinat ya da harita bağlantısı. */
export function hasAddress(raw: string): boolean {
  const s = flat(raw);
  return ADDRESS.some((r) => r.test(s));
}

/** Semt alanına yazılmış açık adres (sokak, kapı no, apartman). Cadde adı tek başına semt sayılır (İstiklal Caddesi). */
export function areaIsAddress(raw: string): boolean {
  return hasAddress(raw) || hasContact(raw) || /\b(sokak|sokagi|sok|sk|apt|apartman|apartmani|daire)\b|\bno\s*[:.]?\s*[0-9]|[0-9]+\s*\/\s*[0-9]+/.test(flat(raw));
}
/** Ekranda gösterilecek semt: açık adres yazılmışsa boş (yerine ilçe adı görünür). */
export function safeArea(raw: string | null | undefined): string {
  return raw && !areaIsAddress(raw) ? raw : '';
}

// --- Kişisel iletişim bilgisi ---
// Sosyal medya hesabı (@ad, instagram.com/ad) serbesttir; numara, IBAN ve e-posta değildir.
// ":" ayraç sayılmaz, yoksa "5.12.2026 9:30" numara sanılırdı. Desenler SQL'deki keddy_has_contact ile birebir aynıdır.
export const CONTACT = [
  /(^|[^0-9])((\+|00)?[^0-9a-z:]{0,3}90)?[^0-9a-z:]{0,3}0?[^0-9a-z:]{0,3}5([^0-9a-z:]{0,3}[0-9]){9}([^0-9]|$)/, // cep: 0532 123 45 67, +90 (532)…
  /(^|[^0-9])((\+|00)?[^0-9a-z:]{0,3}90[^0-9a-z:]{0,3})?0?[^0-9a-z:]{0,3}[2-4][0-9]{2}[^0-9a-z:]{0,3}[0-9]{3}[^0-9a-z:]{0,3}[0-9]{2}[^0-9a-z:]{0,3}[0-9]{2}([^0-9]|$)/, // sabit hat: 0212 123 45 67
  /\+[^0-9a-z:]{0,3}[1-9]([^0-9a-z:]{0,3}[0-9]){7,}/, // yurt dışı: +49 151 …
  /(^|[^0-9a-z_.])[0-9]{10,}/, // bitişik uzun numara
  /(^|[^a-z])tr[^0-9a-z:]{0,3}[0-9]{2}([^0-9a-z:]{0,3}[0-9]){20}/, // IBAN
  /(wa\.me|whatsapp\.com)\//, // WhatsApp bağlantısı
  /[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/, // e-posta
];
export function hasContact(raw: string): boolean {
  const s = flat(raw);
  return CONTACT.some((r) => r.test(s));
}

export type TextProblem = 'bad_words' | 'address' | 'contact';
/** Yorum yayınlanamıyorsa nedeni; uygunsa null. */
export function textProblem(raw: string): TextProblem | null {
  if (hasBadWords(raw)) return 'bad_words';
  if (hasAddress(raw)) return 'address';
  if (hasContact(raw)) return 'contact';
  return null;
}
