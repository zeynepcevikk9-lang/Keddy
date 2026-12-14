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

export function usernameToEmail(name: string): string {
  return `${name}@${USERNAME_EMAIL_DOMAIN}`;
}

export function usernameFromEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.toLowerCase().split('@');
  return domain === USERNAME_EMAIL_DOMAIN && local ? local : null;
}
