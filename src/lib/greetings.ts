// Keşfet'in karşılama cümlesi: saate göre dört grup, her grupta sırayla değişen üç cümle (gün içinde aynı kalır).
export const GREETING_COUNT = 3;

export type GreetingPart = 'morning' | 'day' | 'evening' | 'night';
export type GreetingKey = `home.hi.${GreetingPart}.${0 | 1 | 2}`;

export function greetingPart(hour: number): GreetingPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'day';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}

/** `day`: gün anahtarı (YYYY-AA-GG). */
export function greetingKey(hour: number, day: string): GreetingKey {
  const n = Math.round(Date.parse(day) / 86400_000) % GREETING_COUNT;
  return `home.hi.${greetingPart(hour)}.${n as 0 | 1 | 2}`;
}
