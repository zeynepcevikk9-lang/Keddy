// GEÇİCİ önizleme: ?yon=k&saat=morning|day|evening|night (birleştirilmeyecek)
import './yon.css';
import type { DayPart } from '../lib/dayPart';
import { dayPart } from '../lib/dayPart';
const q = new URLSearchParams(location.search);
export const yon = q.get('yon') ?? '';
export const yonPart = (): DayPart => (q.get('saat') as DayPart) ?? dayPart(new Date());
export const yonSrc = (n: string) => `photos/yon/${n}-${yonPart()}.webp`;
const POS: Record<string, string> = { side: '45% 50%', welcome: '50% 70%', profil: '50% 60%' };
export function YonArt({ slot }: { slot: string }) {
  return (
    <div className={`yon yon-${slot}`}>
      <img src={import.meta.env.BASE_URL + yonSrc(slot === 'side' ? 'gate' : slot)} alt="" style={{ objectPosition: POS[slot] ?? '50% 60%' }} />
    </div>
  );
}
const h = (n: string, tr: string, en: string) => ({ src: yonSrc(n), alt: { tr, en }, place: { tr, en }, credit: 'Wikimedia Commons', focus: '50% 100%' });
export const yonHome = () => [h('kiz', 'Kız Kulesi', 'Maiden’s Tower'), h('kopru', 'Boğaz Köprüsü', 'Bosphorus Bridge'), h('haydar', 'Haydarpaşa', 'Haydarpaşa'), h('yali', 'Boğaz yalısı', 'Bosphorus mansion')].slice(Number(q.get('kare') ?? 0));
