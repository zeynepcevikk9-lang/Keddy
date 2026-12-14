import { describe, expect, it } from 'vitest';
import { ENCODE_STEPS, MAX_INPUT_BYTES, validateInput } from '../src/lib/commentPhoto';

describe('yorum fotoğrafı sınırları', () => {
  it('desteklenen türleri kabul eder', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/heic']) expect(validateInput({ type, size: 1000 })).toBeNull();
  });
  it('başka türleri reddeder', () => {
    expect(validateInput({ type: 'image/gif', size: 1000 })).toBe('type');
    expect(validateInput({ type: 'video/mp4', size: 1000 })).toBe('type');
    expect(validateInput({ type: 'application/pdf', size: 1000, name: 'x.pdf' })).toBe('type');
  });
  it('türü boş bildiren telefonlarda uzantıya bakar', () => {
    expect(validateInput({ type: '', size: 1000, name: 'IMG_0001.HEIC' })).toBeNull();
    expect(validateInput({ type: '', size: 1000, name: 'notlar.txt' })).toBe('type');
  });
  it('15 MB üstünü reddeder', () => {
    expect(validateInput({ type: 'image/jpeg', size: MAX_INPUT_BYTES + 1 })).toBe('tooBig');
    expect(validateInput({ type: 'image/jpeg', size: MAX_INPUT_BYTES })).toBeNull();
  });
  it('küçültme adımları giderek küçülür', () => {
    for (let i = 1; i < ENCODE_STEPS.length; i++) {
      expect(ENCODE_STEPS[i].side).toBeLessThan(ENCODE_STEPS[i - 1].side);
      expect(ENCODE_STEPS[i].quality).toBeLessThan(ENCODE_STEPS[i - 1].quality);
    }
  });
});
