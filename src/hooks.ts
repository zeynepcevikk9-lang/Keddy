import { useEffect, useMemo, useState } from 'react';
import { useApp } from './AppContext';
import { dailyTasks, localDayKey, streak } from './lib/tasks';

/** Bugünün gün anahtarı; gece yarısı geçince kendiliğinden yenilenir. */
export function useToday(): string {
  const [day, setDay] = useState(() => localDayKey(new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setDay(localDayKey(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return day;
}

export function useDailyTasks() {
  const { cats, sightings } = useApp();
  const day = useToday();
  return useMemo(
    () => ({ day, tasks: dailyTasks(day, sightings, cats), streak: streak(day, sightings, cats) }),
    [day, sightings, cats],
  );
}
