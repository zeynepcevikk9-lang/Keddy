import { describe, expect, it } from 'vitest';
import { smallPath, withSmall } from '../src/lib/smallPhoto';

// Sunucunun kabul ettiği yol biçimi (0019_security_hardening.sql)
const SERVER = /^[0-9a-f-]{36}\/[A-Za-z0-9-]{1,64}\.(jpg|webp)$/;
const uid = '11111111-1111-4111-8111-111111111111';

describe('küçük fotoğraf', () => {
  it('yeni fotoğrafın küçük kopyası vardır, yolu sunucu kuralına uyar', () => {
    const path = `${withSmall(`${uid}/${uid}`)}.jpg`;
    expect(smallPath(path)).toBe(`${uid}/${uid}-k-s.jpg`);
    expect(path).toMatch(SERVER);
    expect(smallPath(path)).toMatch(SERVER);
  });
  it('eski fotoğraf olduğu gibi kalır', () => {
    expect(smallPath(`${uid}/${uid}.jpg`)).toBe(`${uid}/${uid}.jpg`);
  });
});
