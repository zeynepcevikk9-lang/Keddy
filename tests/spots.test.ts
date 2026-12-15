import { describe, expect, it } from 'vitest';
import { hoodById } from '../src/data/guide';
import { PHOTO_SPOTS, spotsNear } from '../src/data/photoSpots';
import { STORY, STORY_LEAD, STORY_SOURCES, STORY_TITLE } from '../src/data/story';
import { distanceMeters, inIstanbul } from '../src/lib/geo';

describe('Fotoğraf noktaları', () => {
  it('hepsi İstanbul içinde, semtleri rehberde var, kimlikler tekil', () => {
    expect(new Set(PHOTO_SPOTS.map((s) => s.id)).size).toBe(PHOTO_SPOTS.length);
    for (const s of PHOTO_SPOTS) {
      expect(inIstanbul(s)).toBe(true);
      const hood = hoodById(s.hood);
      expect(hood, s.id).toBeTruthy();
      expect(s.name.tr && s.name.en && s.frame.tr && s.frame.en).toBeTruthy();
    }
  });

  it('konuma göre en yakından uzağa sıralanır', () => {
    const near = spotsNear({ lat: 40.99, lng: 29.024 }, distanceMeters);
    expect(near[0].spot.id).toBe('kadikoy-pier');
    for (let i = 1; i < near.length; i++) expect(near[i].meters!).toBeGreaterThanOrEqual(near[i - 1].meters!);
    expect(spotsNear(null, distanceMeters).every((x) => x.meters === undefined)).toBe(true);
  });
});

describe('İstanbul ve kedileri yazısı', () => {
  it('TR ve EN tam, kaynak satırı var', () => {
    for (const t of [STORY_TITLE, STORY_LEAD, STORY_SOURCES, ...STORY.flatMap((p) => [p.title, p.body])]) {
      expect(t.tr.length).toBeGreaterThan(3);
      expect(t.en.length).toBeGreaterThan(3);
    }
    expect(STORY_SOURCES.tr).toContain('5199');
  });
});
