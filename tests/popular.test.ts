import { describe, expect, it } from 'vitest';
import { popularScore, rankPopular } from '../src/lib/popular';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const cats = [
  { id: 'sukru', createdAt: ago(500) },
  { id: 'pamuk', createdAt: ago(900) },
];

describe('rankPopular (0012_popular_cats.sql ile aynı puan)', () => {
  it('aynı kişinin aynı gün yorumlarından en çok 3 sayılır, kendi beğenisi sayılmaz', () => {
    const comments = [1, 2, 3, 4, 5].map((i) => ({ id: `a${i}`, catId: 'sukru', userId: 'A', createdAt: ago(1) }));
    comments.push({ id: 'b1', catId: 'sukru', userId: 'B', createdAt: ago(2) });
    const likes = [
      { commentId: 'a1', userId: 'B', at: NOW - 1000 },
      { commentId: 'a1', userId: 'A', at: NOW - 1000 },
    ];
    const sightings = [
      { catId: 'sukru', userId: 'A', createdAt: ago(20) },
      { catId: 'sukru', userId: 'A', createdAt: ago(21) },
    ];
    const [top] = rankPopular({ cats, comments, likes, sightings }, 7, 5, NOW);
    expect(top).toMatchObject({ catId: 'sukru', comments: 4, people: 2, likes: 1, sightings: 1 });
    expect(top.score).toBe(17);
  });

  it('zaman penceresi dışındakiler ve gizli kediler sayılmaz; sıralama puana göre', () => {
    const comments = [
      { id: 'p1', catId: 'pamuk', userId: 'A', createdAt: ago(20 * 24) },
      { id: 'p2', catId: 'pamuk', userId: 'B', createdAt: ago(20 * 24) },
      { id: 's1', catId: 'sukru', userId: 'A', createdAt: ago(3) },
      { id: 'g1', catId: 'gizli', userId: 'A', createdAt: ago(1) },
    ];
    const week = rankPopular({ cats, comments, likes: [], sightings: [] }, 7, 5, NOW);
    expect(week.map((p) => p.catId)).toEqual(['sukru']);
    const month = rankPopular({ cats, comments, likes: [], sightings: [] }, 30, 5, NOW);
    expect(month.map((p) => p.catId)).toEqual(['pamuk', 'sukru']);
    expect(rankPopular({ cats, comments, likes: [], sightings: [] }, 30, 1, NOW)).toHaveLength(1);
  });

  it('puan formülü', () => {
    expect(popularScore({ comments: 3, people: 3, likes: 0, sightings: 3 })).toBe(21);
  });
});
