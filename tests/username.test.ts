import { describe, expect, it } from 'vitest';
import { normalizeUsername, usernameFromEmail, usernameProblem, usernameToEmail } from '../src/lib/username';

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
