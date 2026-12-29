import { useContext, useEffect, useMemo, useState } from 'react';
import { useApp } from './AppContext';
import { LangContext } from './i18n';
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

/** Dakikada bir yenilenen saat: görseller ve selam gün içinde kendiliğinden değişir. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function useDailyTasks() {
  const { cats, sightings } = useApp();
  const day = useToday();
  return useMemo(
    () => ({ day, tasks: dailyTasks(day, sightings, cats), streak: streak(day, sightings) }),
    [day, sightings, cats],
  );
}

/** Tarihi seçili dilde, İstanbul saatiyle yazar. */
export function useFmtDate() {
  const { lang } = useContext(LangContext);
  return (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Date(iso).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { timeZone: 'Europe/Istanbul', ...opts });
}
