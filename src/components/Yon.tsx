// GEÇİCİ: önizleme (yön g: altın saat, k: ebru kolaj, h: ebru harita)
import './yon.css';
export const yon = new URLSearchParams(location.search).get('yon') ?? '';
const p = (n: string) => `${import.meta.env.BASE_URL}photos/yon/${n}.webp`;
const POS: Record<string, string> = { 'g-side': '45% 50%', 'k-side': '40% 50%', 'g-welcome': '50% 40%', 'g-profile': '40% 40%', 'c-profile': '50% 60%', 'k-profile': '50% 62%', 'h-profile': '50% 70%', 'c-side': '45% 50%', 'c-welcome': '50% 80%' };
export function YonArt({ slot }: { slot: 'gate' | 'side' | 'welcome' | 'profile' }) {
  const n = slot === 'side' ? 'gate' : slot;
  const pos = POS[`${yon}-${slot}`] ?? '50% 50%';
  return (
    <div className={`yon yon-${yon} yon-${slot}`}>
      <img src={p(`${yon}-${n}`)} alt="" style={{ objectPosition: pos }} />
    </div>
  );
}
