// Keşfet sahnesinin zamanı: İstanbul'da güneşin gerçek yüksekliğine göre. Kışın akşam erken, yazın geç gelir.
import type { RouteTheme, WalkRoute } from '../data/guide';
import { sunAltitude } from './daylight';

export type DayPart = 'morning' | 'day' | 'evening' | 'night';

/** Güneş bundan alçaksa ışık sıcaktır (sabah ya da akşam); ufkun bu kadar altında gece başlar. */
const LOW_SUN = 12;
const NIGHT = -7;

export function dayPart(d: Date): DayPart {
  const alt = sunAltitude(d);
  if (alt < NIGHT) return 'night';
  if (alt >= LOW_SUN) return 'day';
  return sunAltitude(new Date(d.getTime() + 60_000)) > alt ? 'morning' : 'evening';
}

/** Günün saatine yakışan rota temaları. Gece rota önerilmez: kimse karanlıkta sokağa çağrılmaz. */
const THEMES: Record<Exclude<DayPart, 'night'>, RouteTheme[]> = {
  morning: ['photo', 'history'],
  day: ['food', 'cats'],
  evening: ['sunset'],
};

/**
 * Günün önerileri: ilki günün önerisi, gerisi "Başka öner" sırası. Gün içinde değişmez, ertesi gün değişir.
 * `ordered` konum biliniyorsa yakından uzağa sıralıdır; o zaman en yakın birkaç rota arasından seçilir.
 */
export function routePicks(part: DayPart, ordered: WalkRoute[], day: number, near: boolean): WalkRoute[] {
  if (part === 'night') return [];
  let list = ordered.filter((r) => r.themes.some((th) => THEMES[part].includes(th)));
  if (near) list = list.slice(0, 5);
  const k = list.length ? day % list.length : 0;
  return [...list.slice(k), ...list.slice(0, k)];
}
