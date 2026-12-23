// Yakalama anında gösterilen kazanç: son görme olmasaydı puan ve görevler ne olurdu, şimdi ne?
import { type SightingLike, totalXp } from './levels';
import { dailyTasks, localDayKey, type TaskCat, type TaskId } from './tasks';

export type CatchReward = { gained: number; before: number; after: number; tasksDone: TaskId[] };

export function catchReward(sightings: SightingLike[], cats: (TaskCat & { firstDiscovererId: string | null })[], userId: string, catId: string): CatchReward | null {
  const last = sightings.filter((s) => s.catId === catId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!last) return null;
  const rest = sightings.filter((s) => s !== last);
  const discovered = new Set(cats.filter((c) => c.firstDiscovererId === userId).map((c) => c.id));
  const discoveredBefore = new Set(discovered);
  if (!rest.some((s) => s.catId === catId)) discoveredBefore.delete(catId);
  const after = totalXp(sightings, discovered);
  const before = totalXp(rest, discoveredBefore);
  const day = localDayKey(new Date(last.createdAt));
  const was = new Set(dailyTasks(day, rest, cats).filter((x) => x.done).map((x) => x.id));
  const tasksDone = dailyTasks(day, sightings, cats).filter((x) => x.done && !was.has(x.id)).map((x) => x.id);
  return { gained: after - before, before, after, tasksDone };
}
