// Ara sıra uğrayan kedi (components/VisitCat.tsx) ne zaman gelir: nadir, araya girmeden, günde en çok üç kez.

export type VisitScene = 'knock' | 'yarn' | 'stretch';
export const SCENES: VisitScene[] = ['knock', 'yarn', 'stretch'];

/** Uygulama bu kadar süre açık kalmadan (ekranda görünürken) kedi gelmez. */
export const FIRST_AFTER_MS = 100_000;
/** İki ziyaret arası en az bu kadar. */
export const GAP_MS = 25 * 60_000;
export const MAX_PER_DAY = 3;
/** Son dokunuş, kaydırma ya da yazıdan sonra bu kadar durgunluk beklenir. */
export const IDLE_MS = 4000;

export interface VisitLog {
  day: string;
  count: number;
  last: number;
  scene: VisitScene | null;
}

const KEY = 'keddy.visitCat';
const EMPTY: VisitLog = { day: '', count: 0, last: 0, scene: null };

const dayOf = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function visitDue(log: VisitLog, now: number, openMs: number, idleMs: number): boolean {
  if (openMs < FIRST_AFTER_MS || idleMs < IDLE_MS) return false;
  if (log.day === dayOf(now) && log.count >= MAX_PER_DAY) return false;
  // Saat geri alındıysa eski kayıt kediyi sonsuza dek durdurmasın.
  return log.last > now || now - log.last >= GAP_MS;
}

/** Üst üste aynı sahne gelmez. */
export function nextScene(last: VisitScene | null, random = Math.random()): VisitScene {
  const rest = SCENES.filter((s) => s !== last);
  return rest[Math.min(rest.length - 1, Math.floor(random * rest.length))];
}

export function logVisit(log: VisitLog, now: number, scene: VisitScene): VisitLog {
  const day = dayOf(now);
  return { day, count: log.day === day ? log.count + 1 : 1, last: now, scene };
}

export function loadVisits(): VisitLog {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return EMPTY;
  }
}

/** Kaydedilemezse (gizli sekme) false: sınır tutulamayacağı için kedi hiç gelmez. */
export function saveVisits(log: VisitLog): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(log));
    return true;
  } catch {
    return false;
  }
}

/** Kedinin çıkabildiği sakin ekranlar. Kamera, kedi sayfası (kart açılışı, aksesuar) ve Yardım bilerek yok. */
const CALM_ROUTES = new Set(['map', 'explore', 'collection', 'tasks', 'profile']);
export const visitRoute = (route: string) => CALM_ROUTES.has(route || 'map');
