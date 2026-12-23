// Kedi isimleri el değiştirir: ilk bulan ismi verir; kediyi 5'ten fazla FARKLI günde (en az 6 gün) görmüş
// biri ismi değiştirebilir. Kurallar sunucuda zorunludur (supabase/migrations/0016_cat_renames.sql);
// buradaki saf fonksiyonlar ekranı ve yerel deneme modunu aynı kurallarla çalıştırır.
//
// Uygunsuz isim süzgeci SQL'deki listelerle birebir aynıdır (tests/catNames.test.ts karşılaştırır).

import { hasBadWords, hasContact } from './textFilter';

/** "5'ten fazla gün": aynı kediyle en az bu kadar farklı günde karşılaşmak gerekir. */
export const RENAME_MIN_DAYS = 6;
/** Yeni isim bu kadar gün korunur; bu sürede kimse değiştiremez. */
export const NAME_PROTECT_DAYS = 3;
/** Aynı kişi aynı kediyi en fazla bu kadar günde bir yeniden adlandırır. */
export const RENAME_COOLDOWN_DAYS = 7;
/** İsim değiştirmek için kediyi son bu kadar gün içinde görmüş olmak gerekir. */
export const RECENT_DAYS = 30;
/** Kişi başına günde en çok bu kadar isim değişikliği. */
export const RENAMES_PER_DAY = 3;
/** Aynı anda bu kadar kedinin ismini taşıyan kişi "İsim kralı" olur. */
export const NAME_KING_AT = 3;

export const NAME_MIN = 2;
export const NAME_MAX = 24;

const DAY = 86_400_000;

// --- Uygunsuz isim süzgeci (TR + EN) ---
// Liste sözcükleri "katla" çıktısıyla yazılır: küçük harf, Türkçe harfler sadeleşmiş (ı hariç), tekrar eden harfler tek.
// ı ayrı tutulur: "sık", "sıkıcı" gibi masum sözcükler yakalanmasın.

/** Sözcüğün tamamı bunlardan biriyse reddedilir. */
export const BAD_EXACT = [
  'am', 'amk', 'amq', 'aq', 'mk', 'oc', 'pic', 'sik', 'got', 'ipne', 'gavat', 'kahpe', 'sex', 'seks',
  'fuck', 'shit', 'cunt', 'dick', 'cock', 'pusy', 'whore', 'slut', 'niger', 'niga', 'fag', 'rape', 'nazi', 'twat', 'penis', 'vagina',
  'ashole', 'bastard', 'wanker', 'retard',
];
/** Sözcük bunlardan biriyle başlıyorsa reddedilir. */
export const BAD_PREFIX = [
  'orospu', 'orosbu', 'orspu', 'amcik', 'aminak', 'yarak', 'dalyarak', 'sikt', 'siker', 'sikis', 'sikim', 'sikik', 'sikiy',
  'pezeven', 'pezo', 'yavsak', 'gotver', 'kaltak', 'surtuk', 'fahis', 'kerhane', 'tasak', 'ibne',
  'fuck', 'motherf', 'bitch', 'shit', 'cunt', 'whore', 'slut', 'porn', 'fagot', 'nigers', 'hitler', 'rapist',
];
/** Harfler birleştirilince (boşluk/nokta ile bölünmüş: "o r o s p u") içinde geçiyorsa reddedilir. */
export const BAD_JOINED = [
  'orospu', 'amcik', 'yarak', 'siktir', 'pezevenk', 'yavsak', 'gotveren', 'kahpe', 'fuck', 'bitch', 'whore', 'fagot', 'porn',
];

const LETTER_MAP: Record<string, string> = {
  ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e', è: 'e', ë: 'e', á: 'a', à: 'a', ä: 'a', ó: 'o', ò: 'o', í: 'i', ì: 'i', ú: 'u', ù: 'u', ñ: 'n',
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i',
};

/** Süzgecin karşılaştırdığı biçim. SQL'deki keddy_fold ile aynı adımlar. */
export function foldName(s: string): string {
  const lower = s.toLocaleLowerCase('tr');
  let out = '';
  for (const ch of lower) out += LETTER_MAP[ch] ?? ch;
  return out.replace(/(.)\1+/gu, '$1');
}

/** Baştaki/sondaki boşluklar atılır, aradaki boşluklar teke iner. */
export function cleanName(s: string): string {
  return s.trim().replace(/\s+/gu, ' ');
}

export type NameProblem = 'short' | 'long' | 'chars' | 'bad';

const ALLOWED = /^[\p{L}\p{N} '’.-]+$/u;
const HAS_LETTER = /\p{L}/u;
const LINKY = /(https?|www\.|\.(com|net|org|tr|io)\b)/iu;

/** İsim kabul edilmiyorsa nedeni; uygunsa null. `max` yeni kedide 40, yeniden adlandırmada 24. */
export function nameProblem(raw: string, max = NAME_MAX): NameProblem | null {
  const name = cleanName(raw);
  const len = [...name].length;
  if (len < NAME_MIN) return 'short';
  if (len > max) return 'long';
  if (!ALLOWED.test(name) || !HAS_LETTER.test(name) || LINKY.test(name)) return 'chars';
  if (isBadName(name)) return 'bad';
  return null;
}

/** Bu listeler ya da yorum süzgeci (textFilter.ts; sunucuda 0017) takılıyorsa isim uygunsuzdur. */
export function isBadName(raw: string): boolean {
  if (hasBadWords(raw) || hasContact(raw)) return true;
  const f = foldName(raw);
  const words = f.split(/[^a-zı]+/u).filter(Boolean);
  if (words.some((w) => BAD_EXACT.includes(w) || BAD_PREFIX.some((p) => w.startsWith(p)))) return true;
  const joined = f.replace(/[^a-zı]/gu, '');
  return BAD_JOINED.some((b) => joined.includes(b));
}

// --- Kim değiştirebilir ---

/** Sunucunun (ya da yerel deponun) bildirdiği durum: kural hesabı sunucudaki rename_cat ile aynıdır. */
export type RenameStatus = {
  /** Bu kişinin kediyle karşılaştığı farklı gün sayısı (İstanbul günü). */
  days: number;
  /** Bu kişinin son görmesi. */
  lastSeenAt: string | null;
  /** Şu anki ismi bu kişi mi verdi? */
  namer: boolean;
  /** Şu anki isim ne zaman verildi? */
  namedAt: string;
  /** Bu kişinin bu kediye son isim değişikliği (ilk isim sayılmaz). */
  myLastRenameAt: string | null;
  /** Bu kişinin son 24 saatteki isim değişiklikleri. */
  renamesToday: number;
};

export type RenameBlock =
  | 'need_account'
  | 'already_namer'
  | 'need_days'
  | 'need_recent'
  | 'name_fresh'
  | 'rename_cooldown'
  | 'rate_limit';

/** İsim değiştirmenin önündeki engel (sırayla ilk tutan) ve ne zaman kalkacağı; serbestse null. */
export function renameBlock(s: RenameStatus, isGuest: boolean, now = new Date()): { code: RenameBlock; until?: Date } | null {
  const t = now.getTime();
  if (isGuest) return { code: 'need_account' };
  if (s.namer) return { code: 'already_namer' };
  if (s.days < RENAME_MIN_DAYS) return { code: 'need_days' };
  if (!s.lastSeenAt || t - Date.parse(s.lastSeenAt) > RECENT_DAYS * DAY) return { code: 'need_recent' };
  const fresh = Date.parse(s.namedAt) + NAME_PROTECT_DAYS * DAY;
  if (fresh > t) return { code: 'name_fresh', until: new Date(fresh) };
  if (s.myLastRenameAt) {
    const cool = Date.parse(s.myLastRenameAt) + RENAME_COOLDOWN_DAYS * DAY;
    if (cool > t) return { code: 'rename_cooldown', until: new Date(cool) };
  }
  if (s.renamesToday >= RENAMES_PER_DAY) return { code: 'rate_limit' };
  return null;
}

/** İsim geçmişinin bir satırı (en yenisi başta; ilk satır şu anki isim). */
export type NameEntry = {
  name: string;
  /** İsmi veren (@kullanıcıadı ya da takma ad); hesap silindiyse null. */
  by: string | null;
  byMe: boolean;
  at: string;
  /** İlk isim değil, sonradan değiştirilmiş. */
  renamed: boolean;
};

export type CatNames = { history: NameEntry[]; status: RenameStatus | null };

/** Eski ismimi biri değiştirdi. */
export type NameEvent = { catId: string; oldName: string; newName: string; by: string | null; at: string };

export type NameStats = {
  /** Şu an ismini taşıyan kedi sayısı (ilk isimler dahil). */
  held: number;
  /** Başkasından aldığı isimler (yeniden adlandırmalar). */
  taken: number;
  /** Başkalarının değiştirdiği isimleri. */
  lost: number;
};

export function isNameKing(s: NameStats | null | undefined): boolean {
  return !!s && s.held >= NAME_KING_AT;
}

/** Bildirimlerin en son bakıldığı an (cihazda). İlk açılışta son 7 gün gösterilir. */
export const NAME_EVENTS_KEY = 'keddy.names.seenAt';
export function nameEventsSince(saved: string | null, now = new Date()): string {
  return saved && !Number.isNaN(Date.parse(saved)) ? saved : new Date(now.getTime() - 7 * DAY).toISOString();
}

/** Bir kişinin bir kediyle karşılaştığı farklı günler (İstanbul saatine göre; sunucuyla aynı). */
export function istanbulDays(dates: string[]): number {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
  return new Set(dates.map((d) => fmt.format(new Date(d)))).size;
}
