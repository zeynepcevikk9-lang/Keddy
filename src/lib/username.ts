// Twitter gibi benzersiz kullanıcı adı. Kurallar sunucudaki kontrolle aynı (supabase/migrations/0002_usernames.sql).
import { hasBadWords } from './textFilter';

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

/** Kimsenin alamayacağı adlar (Keddy'yi taklit etmesin). Sunucudaki listeyle aynı: 0019_week_board.sql */
export const RESERVED_USERNAMES = ['keddy', 'admin', 'moderator', 'destek', 'support', 'yonetici'];

/** Yeni hesapta alınamayacak ad: küfür, hakaret ya da taklit. Girişte bakılmaz (var olan hesaplar açılabilsin). */
export function usernameBlocked(name: string): boolean {
  return RESERVED_USERNAMES.includes(name) || [name, name.replace(/_/g, ' '), name.replace(/_/g, '')].some(hasBadWords);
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
