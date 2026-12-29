// Keşfet'in karşılama cümlesi: günün dört bölümü (görselle birlikte değişir), her birinde sırayla değişen üç cümle.
import type { DayPart } from './dayPart';

export const GREETING_COUNT = 3;

export type GreetingKey = `home.hi.${DayPart}.${0 | 1 | 2}`;

/** `day`: gün anahtarı (YYYY-AA-GG). */
export function greetingKey(part: DayPart, day: string): GreetingKey {
  const n = Math.round(Date.parse(day) / 86400_000) % GREETING_COUNT;
  return `home.hi.${part}.${n as 0 | 1 | 2}`;
}
