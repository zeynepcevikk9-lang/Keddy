import { describe, expect, it } from 'vitest';
import { isEmailLogin, isValidEmail, normalizeUsername, readAuthRedirect, usernameFromEmail, usernameProblem, usernameToEmail } from '../src/lib/username';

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
