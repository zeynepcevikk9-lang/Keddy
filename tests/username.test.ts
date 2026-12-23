import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isEmailLogin, isValidEmail, normalizeUsername, readAuthRedirect, RESERVED_USERNAMES, usernameBlocked, usernameFromEmail, usernameProblem, usernameToEmail } from '../src/lib/username';

describe('kullanıcı adı', () => {
  it('normalize eder', () => {
    expect(normalizeUsername('  @Pamuk')).toBe('pamuk');
    expect(normalizeUsername('Şükrü Kedi')).toBe('sukru_kedi');
    expect(normalizeUsername('IŞIL.çiğdem')).toBe('isil_cigdem');
    expect(normalizeUsername('Ali-Veli')).toBe('ali_veli');
  });
  it('kuralları kontrol eder', () => {
    expect(usernameProblem('ab')).toBe('short');
    expect(usernameProblem('a'.repeat(21))).toBe('long');
    expect(usernameProblem('kedi!')).toBe('chars');
    expect(usernameProblem('kedi_sever_34')).toBeNull();
  });
  it('iç adrese çevirir ve geri okur', () => {
    const e = usernameToEmail('pamuk');
    expect(e).toBe('pamuk@users.catstanbul.invalid');
    expect(usernameFromEmail(e)).toBe('pamuk');
    expect(usernameFromEmail('Pamuk@USERS.catstanbul.invalid')).toBe('pamuk');
    expect(usernameFromEmail('zeynep@gmail.com')).toBeNull();
    expect(usernameFromEmail(null)).toBeNull();
  });
});

describe('e-posta ile giriş ve kurtarma', () => {
  it('e-posta mı kullanıcı adı mı ayırır', () => {
    expect(isEmailLogin('zeynep@example.com')).toBe(true);
    expect(isEmailLogin(' @pamuk ')).toBe(false);
    expect(isEmailLogin('pamuk')).toBe(false);
  });
  it('e-posta biçimini kontrol eder, iç adresi kabul etmez', () => {
    expect(isValidEmail('a.b@mail.com.tr')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('bosluk var@mail.com')).toBe(false);
    expect(isValidEmail('pamuk@users.catstanbul.invalid')).toBe(false);
  });
  it('sıfırlama bağlantısını tanır', () => {
    expect(readAuthRedirect('#access_token=x&expires_in=3600&refresh_token=y&token_type=bearer&type=recovery')).toBe('recovery');
    expect(readAuthRedirect('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toBe('expired');
    expect(readAuthRedirect('#access_token=x&type=signup')).toBe('none');
    expect(readAuthRedirect('#/map')).toBe('none');
    expect(readAuthRedirect('')).toBe('none');
  });
});

describe('kullanılamayan adlar', () => {
  // Örnekler ve ad listesi sunucudakiyle aynı olmalı (0019_security_hardening.sql ve SQL testi).
  const migration = readFileSync(new URL('../supabase/migrations/0019_security_hardening.sql', import.meta.url), 'utf8');
  const sqlTest = readFileSync(new URL('../supabase/tests/97_security_hardening.sql', import.meta.url), 'utf8');
  const words = (text: string, tag: string) => {
    const line = text.split('\n').find((l) => l.includes(tag))!;
    return [...line.slice(line.indexOf('array['), line.lastIndexOf(']')).matchAll(/'([^']*)'/g)].map((m) => m[1]);
  };
  it('resmî adlar SQL ile aynı', () => expect(words(migration, '-- username:reserved')).toEqual(RESERVED_USERNAMES));
  it('resmî görünen ve küfürlü adlar engellenir', () => {
    for (const n of words(sqlTest, '-- username:blocked')) expect(usernameBlocked(n), n).toBe(true);
  });
  it('sıradan adlar serbest', () => {
    for (const n of words(sqlTest, '-- username:ok')) expect(usernameBlocked(n), n).toBe(false);
  });
});
