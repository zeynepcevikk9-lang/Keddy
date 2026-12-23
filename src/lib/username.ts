import { hasBadWords } from './textFilter';

// Twitter gibi benzersiz kullanıcı adı. Kurallar sunucudaki kontrolle aynı (supabase/migrations/0002_usernames.sql).
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;

// Supabase Auth e-postayla çalıştığı için kullanıcı adından teslim edilemeyen bir iç adres türetilir.
// ".invalid" alan adı hiçbir zaman gerçek bir posta kutusuna gitmez.
export const USERNAME_EMAIL_DOMAIN = 'users.catstanbul.invalid';

const TR_MAP: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Kullanıcının yazdığını kurala uygun hâle getirir: baştaki @ ve boşluklar gider, Türkçe harfler sadeleşir, küçük harf. */
export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]|i̇/g, (ch) => TR_MAP[ch] ?? ch)
    .replace(/[\s.-]+/g, '_');
}

export type UsernameProblem = 'short' | 'long' | 'chars';

/** Normalize edilmiş adı kontrol eder; sorun yoksa null döner. */
export function usernameProblem(name: string): UsernameProblem | null {
  if (name.length < USERNAME_MIN) return 'short';
  if (name.length > USERNAME_MAX) return 'long';
  if (!/^[a-z0-9_]+$/.test(name)) return 'chars';
  return null;
}

/** Resmî görünen adlar (0019_security_hardening.sql, keddy_username_blocked ile aynı). */
export const RESERVED_USERNAMES = [
  'admin', 'administrator', 'yonetici', 'moderator', 'mod', 'keddy', 'keddyapp', 'catstanbul', 'destek', 'support', 'yardim', 'help',
  'resmi', 'official', 'sistem', 'system', 'root', 'guvenlik', 'security',
];
const OFFICIAL = 'admin|destek|support|yardim|help|resmi|official|ekip|team';
const OFFICIAL_KEDDY = new RegExp(`keddy.*(${OFFICIAL})|(${OFFICIAL}).*keddy`);
const LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a' };

/** Yeni kayıtta alınamayan ad mı (resmî görünen ya da küfürlü)? Girişte sorulmaz: eski hesaplar etkilenmez. */
export function usernameBlocked(name: string): boolean {
  const plain = name.toLowerCase().replaceAll('_', '').replace(/[0-9]+$/, '').replace(/[0134]/g, (d) => LEET[d]);
  if (RESERVED_USERNAMES.includes(plain) || OFFICIAL_KEDDY.test(plain)) return true;
  // "mk_34" gibi baş harfler serbest.
  return hasBadWords(name.toLowerCase().replace(/(^|_)(mk|mq|oc|aq)(?=_|[0-9]|$)/g, '$1'));
}

export function usernameToEmail(name: string): string {
  return `${name}@${USERNAME_EMAIL_DOMAIN}`;
}

export function usernameFromEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.toLowerCase().split('@');
  return domain === USERNAME_EMAIL_DOMAIN && local ? local : null;
}

/** Giriş kutusuna yazılan e-posta mı, kullanıcı adı mı? (@ ile başlayan "@pamuk" kullanıcı adıdır.) */
export function isEmailLogin(raw: string): boolean {
  return /^[^@\s]+@[^@\s]+$/.test(raw.trim());
}

/** Basit e-posta biçim kontrolü (asıl doğrulamayı sunucu ve gelen bağlantı yapar). */
export function isValidEmail(raw: string): boolean {
  const e = raw.trim();
  return e.length <= 254 && /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(e) && !e.toLowerCase().endsWith(`@${USERNAME_EMAIL_DOMAIN}`);
}

/** Şifre sıfırlama bağlantısından dönüşte adres çubuğundaki parçayı okur. */
export function readAuthRedirect(hash: string): 'none' | 'recovery' | 'expired' {
  const h = hash.replace(/^#\/?/, '');
  if (/(^|&)error(_code)?=/.test(h)) return 'expired';
  if (/(^|&)type=recovery(&|$)/.test(h) && /(^|&)access_token=/.test(h)) return 'recovery';
  return 'none';
}
