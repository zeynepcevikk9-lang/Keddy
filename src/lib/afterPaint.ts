import { startTransition, useEffect, useState } from 'react';

/** Önce ekranın üstü çizilsin: ilk kare ekrana geldikten sonra true olur (aşağıda kalan bölümler o zaman eklenir). */
export function useAfterPaint(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => startTransition(() => setOn(true)), 0);
    });
    // Arka plandaki sekmede kare gelmez; içerik yine de eklensin.
    const spare = window.setTimeout(() => setOn(true), 500);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(spare);
    };
  }, []);
  return on;
}
