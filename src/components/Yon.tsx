// GEÇİCİ: önizleme (yön A/B/C)
import './yon.css';
export const yon = new URLSearchParams(location.search).get('yon') ?? '';
const p = (n: string) => `${import.meta.env.BASE_URL}photos/yon/${n}.webp`;
const PIC: Record<string, Record<string, [string, string]>> = {
  a: { gate: ['a', '78% 60%'], side: ['a', '80% 60%'], welcome: ['a', '50% 52%'], profile: ['a', '50% 46%'] },
  b: { gate: ['b1', '52% 100%'], side: ['b1', '58% 50%'], welcome: ['b3', '66% 30%'], profile: ['b2', '50% 62%'] },
};
export function YonArt({ slot }: { slot: 'gate' | 'side' | 'welcome' | 'profile' }) {
  if (yon === 'c') {
    const cat = slot === 'profile' || slot === 'welcome' ? 'c2' : 'c1';
    return (
      <div className={`yon yon-c yon-${slot}`}>
        <img className="yon-ebru" src={p(slot === 'profile' ? 'ebru-kiremit' : 'ebru-sis')} alt="" />
        <img className="yon-cat" src={p(cat)} alt="" />
      </div>
    );
  }
  const [n, pos] = PIC[yon][slot];
  return (
    <div className={`yon yon-${yon} yon-${slot}`}>
      <img src={p(n)} alt="" style={{ objectPosition: pos }} />
    </div>
  );
}
