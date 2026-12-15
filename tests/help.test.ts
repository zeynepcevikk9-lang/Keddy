import { describe, expect, it } from 'vitest';
import { HELP_ENTRIES } from '../src/data/help';

describe('Yardım listesi', () => {
  it('her telefon numarası resmî kaynakla doğrulanmış', () => {
    for (const h of HELP_ENTRIES.filter((x) => x.phone)) {
      expect(h.verified, h.id).toBe(true);
      expect(h.source, h.id).toBeTruthy();
      expect(h.sourceUrl ?? '', h.id).toMatch(/^https:\/\/(www\.)?[a-z.]*(ibb\.istanbul|gov\.tr)\//);
      expect(h.checkedAt ?? '', h.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('iki dilde metin var', () => {
    for (const h of HELP_ENTRIES) for (const x of [h.title, h.body]) expect(x.tr && x.en, h.id).toBeTruthy();
  });
});
