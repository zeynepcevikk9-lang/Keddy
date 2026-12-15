// Koleksiyon kartlarının teması: kaşif seviyesiyle açılır, seçim bu cihazda saklanır.
import { useCallback, useState } from 'react';
import { unlockedRewards } from './levels';

const KEY = 'catstanbul.cardTheme';

/** Seçilen tema açık değilse (ör. başka cihazdan gelinmişse) açılmış en son temaya düşer. */
export function resolveTheme(chosen: string | null, level: number): string {
  const open = unlockedRewards(level, 'theme').map((r) => r.id);
  if (chosen && open.includes(chosen)) return chosen;
  return open[open.length - 1] ?? 'cream';
}

export function useCardTheme(level: number): [string, (id: string) => void] {
  const [chosen, setChosen] = useState<string | null>(() => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  });
  const set = useCallback((id: string) => {
    setChosen(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // gizli sekmede saklanamazsa yalnızca bu oturumda geçerli
    }
  }, []);
  return [resolveTheme(chosen, level), set];
}
